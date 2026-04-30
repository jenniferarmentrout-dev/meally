import json
import uuid
from decimal import Decimal
from datetime import datetime, timezone
import anthropic
from shared import (
    handle_errors, require_user_id, get_user_or_404, is_gold,
    recipes_table, inventory_table, users_table,
    get_anthropic_api_key, clean_item,
    success, created, no_content, error,
    parse_body, get_path_param, get_query_param,
    create_instacart_recipe_url,
    ValidationError, NotFoundError, SubscriptionError
)

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

VALID_RECIPE_TYPES = {'generated', 'manual', 'bookmarked', 'imported'}

VALID_COMPLEXITY = {'easy', 'medium', 'advanced'}

VALID_CATEGORIES = {
    'breakfast', 'brunch', 'lunch', 'dinner',
    'appetizer', 'side', 'soup', 'salad',
    'poultry', 'beef', 'pork', 'seafood',
    'pasta', 'vegetarian', 'vegan',
    'dessert', 'snack', 'drinks', 'other',
}

REQUIRED_MANUAL_FIELDS   = {'name', 'ingredients', 'steps'}
REQUIRED_BOOKMARK_FIELDS = {'name', 'sourceUrl'}
REQUIRED_IMPORT_FIELDS   = {'sourceUrl'}

# Common unit aliases — normalised to a canonical short form.
# Mirrors normaliseUnit() in meally-app/constants/units.ts.
UNIT_ALIASES = {
    'grams': 'g', 'gram': 'g',
    'kilogram': 'kg', 'kilograms': 'kg',
    'milligram': 'mg', 'milligrams': 'mg',
    'ounce': 'oz', 'ounces': 'oz',
    'pound': 'lb', 'pounds': 'lb', 'lbs': 'lb',
    'milliliter': 'ml', 'milliliters': 'ml', 'millilitre': 'ml', 'millilitres': 'ml',
    'liter': 'L', 'liters': 'L', 'litre': 'L', 'litres': 'L', 'l': 'L',
    'tablespoon': 'tbsp', 'tablespoons': 'tbsp', 'tbs': 'tbsp',
    'teaspoon': 'tsp', 'teaspoons': 'tsp',
    'clove': 'cloves', 'sprig': 'sprigs', 'leaf': 'leaves',
    'stalk': 'stalks', 'slice': 'slices', 'serving': 'servings',
}

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/recipes':
        if method == 'GET':  return list_recipes(event)
        if method == 'POST': return create_recipe(event)

    if path == '/recipes/favorites':
        if method == 'GET': return list_favorites(event)

    if path == '/recipes/generate':
        if method == 'POST': return generate_recipe(event)

    if path == '/recipes/{recipeId}':
        if method == 'GET':    return get_recipe(event)
        if method == 'PUT':    return update_recipe(event)
        if method == 'DELETE': return delete_recipe(event)

    if path == '/recipes/{recipeId}/nutrition':
        if method == 'POST': return calculate_nutrition(event)

    if path == '/recipes/{recipeId}/instacart':
        if method == 'POST': return instacart_link(event)

    return error("Route not found", 404)

# ─── GET /recipes ──────────────────────────────────────────────────────────────

def list_recipes(event):
    """
    Returns all recipes for the current user.
    Optional query params: type, tag, collection
    """
    user_id    = require_user_id(event)
    filter_type       = get_query_param(event, 'type')
    filter_tag        = get_query_param(event, 'tag')
    filter_collection = get_query_param(event, 'collection')

    table = recipes_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])

    # Apply optional filters in Python (dataset is small per user)
    if filter_type:
        items = [r for r in items if r.get('type') == filter_type]
    if filter_tag:
        items = [r for r in items if filter_tag in r.get('tags', [])]
    if filter_collection:
        items = [r for r in items if filter_collection in r.get('collections', [])]

    # Sort: manual/imported first, then generated, then bookmarked
    type_order = {'manual': 0, 'imported': 1, 'generated': 2, 'bookmarked': 3}
    items.sort(key=lambda r: (type_order.get(r.get('type', 'manual'), 9), r.get('name', '')))

    items = [_normalise_recipe_for_response(r) for r in items]
    return success(items)

# ─── GET /recipes/favorites ────────────────────────────────────────────────────

def list_favorites(event):
    """Returns all recipes marked as favourite."""
    user_id = require_user_id(event)

    table = recipes_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = [r for r in response.get('Items', []) if r.get('isFavorite')]
    items.sort(key=lambda r: r.get('name', ''))

    items = [_normalise_recipe_for_response(r) for r in items]
    return success(items)

# ─── POST /recipes/generate ────────────────────────────────────────────────────

def generate_recipe(event):
    """
    Gold only. Generates a full recipe for a given meal name using Claude.
    If a recipe already exists for this meal name, returns the cached version.
    Body: { "mealName": "Spaghetti Bolognese" }
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Recipe generation requires a Meally Gold subscription")

    body      = parse_body(event)
    meal_name = body.get('mealName', '').strip()
    if not meal_name:
        raise ValidationError("mealName is required")

    # Check cache — return existing generated recipe if found
    table    = recipes_table()
    existing = table.query(
        KeyConditionExpression='userId = :uid',
        FilterExpression='#nm = :name AND #tp = :type',
        ExpressionAttributeValues={
            ':uid':  user_id,
            ':name': meal_name,
            ':type': 'generated'
        },
        ExpressionAttributeNames={'#nm': 'name', '#tp': 'type'}
    )
    if existing.get('Items'):
        return success(_normalise_recipe_for_response(existing['Items'][0]))

    # Generate recipe with Claude
    prefs          = user.get('preferences', {})
    household_size = user.get('householdSize', 2)
    inventory      = _get_inventory_names(user_id)
    recipe         = _call_claude_generate_recipe(meal_name, prefs, household_size, inventory)

    now = datetime.now(timezone.utc).isoformat()
    raw_cat = recipe.get('category', 'other')
    item = {
        'userId':       user_id,
        'recipeId':     str(uuid.uuid4()),
        'name':         meal_name,
        'type':         'generated',
        'category':     raw_cat if raw_cat in VALID_CATEGORIES else 'other',
        'complexity':   _normalise_complexity(recipe.get('complexity')),
        'prepTime':     recipe.get('prepTime', ''),
        'cookTime':     recipe.get('cookTime', ''),
        'servings':     recipe.get('servings', user.get('householdSize', 1)),
        'ingredients':  _normalise_ingredients(recipe.get('ingredients', [])),
        'steps':        recipe.get('steps', []),
        'tags':         recipe.get('tags', []),
        'collections':  [],
        'isFavorite':   False,
        'rating':       None,
        'sourceUrl':    None,
        'nutrition':    _normalise_nutrition(recipe.get('nutrition')),
        'createdAt':    now,
        'updatedAt':    now,
        'lastMadeAt':   None
    }

    table.put_item(Item=_to_dynamo_safe(clean_item(item)))
    return created(item)

# ─── POST /recipes ─────────────────────────────────────────────────────────────

def create_recipe(event):
    """
    Creates a new recipe.
    Supports three types:
      - manual:     full recipe entered by the user
      - bookmarked: URL + name + optional notes (no recipe content stored)
      - imported:   Claude extracts recipe from a TikTok or Instagram URL
    """
    user_id = require_user_id(event)
    body    = parse_body(event)

    recipe_type = body.get('type', 'manual')
    if recipe_type not in VALID_RECIPE_TYPES:
        raise ValidationError(f"type must be one of: {', '.join(sorted(VALID_RECIPE_TYPES))}")

    if recipe_type == 'generated':
        raise ValidationError("Use POST /recipes/generate to create generated recipes")

    if recipe_type == 'manual':
        _validate_required(body, REQUIRED_MANUAL_FIELDS)
        item = _build_manual_recipe(user_id, body)

    elif recipe_type == 'bookmarked':
        _validate_required(body, REQUIRED_BOOKMARK_FIELDS)
        item = _build_bookmarked_recipe(user_id, body)

    elif recipe_type == 'imported':
        user = get_user_or_404(user_id)
        if not is_gold(user):
            raise SubscriptionError("Recipe import requires a Meally Gold subscription")
        _validate_required(body, REQUIRED_IMPORT_FIELDS)
        item = _build_imported_recipe(user_id, body)

    recipes_table().put_item(Item=_to_dynamo_safe(clean_item(item)))
    return created(item)

# ─── GET /recipes/{recipeId} ───────────────────────────────────────────────────

def get_recipe(event):
    """Returns a single recipe by ID."""
    user_id   = require_user_id(event)
    recipe_id = get_path_param(event, 'recipeId')

    recipe = _get_recipe_or_404(user_id, recipe_id)
    return success(_normalise_recipe_for_response(recipe))

# ─── PUT /recipes/{recipeId} ───────────────────────────────────────────────────

def update_recipe(event):
    """
    Updates a recipe.
    Allowed fields: name, prepTime, cookTime, servings, ingredients, steps,
                    tags, collections, isFavorite, rating, notes
    """
    user_id   = require_user_id(event)
    recipe_id = get_path_param(event, 'recipeId')
    body      = parse_body(event)

    _get_recipe_or_404(user_id, recipe_id)  # confirm exists

    allowed = {
        'name', 'category', 'complexity', 'prepTime', 'cookTime', 'servings',
        'ingredients', 'steps', 'tags', 'collections',
        'isFavorite', 'rating', 'notes'
    }

    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise ValidationError("No valid fields provided for update")

    if 'category' in updates:
        cat = (updates['category'] or '').lower().strip()
        if cat and cat not in VALID_CATEGORIES:
            raise ValidationError(f"Invalid category. Valid values: {', '.join(sorted(VALID_CATEGORIES))}")
        updates['category'] = cat or None

    if 'complexity' in updates:
        updates['complexity'] = _normalise_complexity(updates['complexity'])

    if 'ingredients' in updates:
        updates['ingredients'] = _normalise_ingredients(updates['ingredients'])

    if 'rating' in updates:
        valid_ratings = {None, 'up', 'down'}
        if updates['rating'] not in valid_ratings:
            raise ValidationError("rating must be 'up', 'down', or null")

    expression_parts  = []
    expression_values = {}
    expression_names  = {}

    for key, value in updates.items():
        expression_parts.append(f"#attr_{key} = :val_{key}")
        expression_values[f":val_{key}"] = value
        expression_names[f"#attr_{key}"] = key

    expression_parts.append("#attr_updatedAt = :val_updatedAt")
    expression_values[":val_updatedAt"] = datetime.now(timezone.utc).isoformat()
    expression_names["#attr_updatedAt"] = "updatedAt"

    recipes_table().update_item(
        Key={'userId': user_id, 'recipeId': recipe_id},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=_to_dynamo_safe(expression_values),
        ExpressionAttributeNames=expression_names
    )

    updated = _get_recipe_or_404(user_id, recipe_id)
    return success(_normalise_recipe_for_response(updated))

# ─── DELETE /recipes/{recipeId} ────────────────────────────────────────────────

def delete_recipe(event):
    """Deletes a recipe."""
    user_id   = require_user_id(event)
    recipe_id = get_path_param(event, 'recipeId')

    _get_recipe_or_404(user_id, recipe_id)  # confirm exists
    recipes_table().delete_item(Key={'userId': user_id, 'recipeId': recipe_id})
    return no_content()

# ─── POST /recipes/{recipeId}/instacart ────────────────────────────────────────

def instacart_link(event):
    """
    Free for all users. Returns an Instacart URL pre-loaded with this recipe's
    ingredients. While the Instacart partner key is pending, the helper returns
    a mocked URL so the UX flow can be tested.
    """
    user_id   = require_user_id(event)
    recipe_id = get_path_param(event, 'recipeId')
    recipe    = _get_recipe_or_404(user_id, recipe_id)

    ingredients = _normalise_ingredients(recipe.get('ingredients', []))
    if not ingredients:
        raise ValidationError("This recipe has no ingredients to send to Instacart")

    # Map our structured ingredients to Instacart line items
    line_items = []
    for ing in ingredients:
        item = {'name': ing.get('name')}
        if ing.get('amount') is not None:
            item['quantity'] = ing['amount']
        if ing.get('unit'):
            item['unit'] = ing['unit']
        line_items.append(item)

    url = create_instacart_recipe_url(
        recipe_name=recipe.get('name', 'Recipe'),
        ingredients=line_items,
        servings=recipe.get('servings'),
    )
    return success({'url': url})

# ─── POST /recipes/{recipeId}/nutrition ────────────────────────────────────────

def calculate_nutrition(event):
    """
    Gold only. Calculates AI-estimated nutrition for an existing recipe and
    saves it. Useful for recipes that don't already have nutrition data —
    typically manual entries or older recipes from before nutrition was added.
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)
    if not is_gold(user):
        raise SubscriptionError("Nutrition calculation requires a Meally Gold subscription")

    recipe_id = get_path_param(event, 'recipeId')
    recipe    = _get_recipe_or_404(user_id, recipe_id)

    # Need ingredients to estimate against
    ingredients = _normalise_ingredients(recipe.get('ingredients', []))
    if not ingredients:
        raise ValidationError("Recipe has no ingredients to estimate nutrition from")

    nutrition = _normalise_nutrition(_call_claude_calculate_nutrition(recipe, ingredients))
    if not nutrition:
        raise ValidationError("Could not estimate nutrition. Please try again.")

    now = datetime.now(timezone.utc).isoformat()
    recipes_table().update_item(
        Key={'userId': user_id, 'recipeId': recipe_id},
        UpdateExpression="SET #nutr = :n, #ua = :ua",
        ExpressionAttributeValues={':n': nutrition, ':ua': now},
        ExpressionAttributeNames={'#nutr': 'nutrition', '#ua': 'updatedAt'},
    )

    updated = _get_recipe_or_404(user_id, recipe_id)
    return success(_normalise_recipe_for_response(updated))

# ─── CLAUDE HELPERS ────────────────────────────────────────────────────────────

def _call_claude_generate_recipe(meal_name, prefs, household_size, inventory):
    """Generate a full recipe for a meal name using Claude."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    prompt = f"""Generate a complete recipe for: {meal_name}

Servings needed: {household_size} {('person' if household_size == 1 else 'people')}
Dietary restrictions: {', '.join(prefs.get('dietaryRestrictions', [])) or 'none'}
Foods to avoid: {', '.join(prefs.get('dislikes', [])) or 'none'}
Cooking skill: {prefs.get('cookingSkillLevel', 'intermediate')}
Available in pantry (use these where possible): {', '.join(inventory) if inventory else 'none'}

Return ONLY a valid JSON object in this exact format — no explanation, no markdown:
{{
  "prepTime": "15 minutes",
  "cookTime": "30 minutes",
  "servings": 4,
  "category": "dinner",
  "complexity": "easy",
  "ingredients": [
    {{ "amount": 200, "unit": "g", "name": "pasta" }},
    {{ "amount": 2, "unit": "cloves", "name": "garlic, minced" }},
    {{ "amount": 2, "unit": null, "name": "large eggs" }},
    {{ "amount": null, "unit": null, "name": "salt to taste" }}
  ],
  "steps": [
    "Boil a large pot of salted water.",
    "Cook pasta according to package instructions."
  ],
  "tags": ["italian", "pasta", "quick"]
}}

complexity must be exactly one of: "easy", "medium", "advanced". Calibrate to the user's cooking skill.

Ingredient rules:
- amount must be a number (use decimals like 0.5 instead of fractions) or null for "to taste" / "a pinch" type entries
- unit must be a short string (e.g. "g", "kg", "ml", "L", "cup", "cups", "tbsp", "tsp", "oz", "lb", "pinch", "dash", "cloves", "slices", "can", "bottle") or null when the count alone is enough (e.g. "2 large eggs")
- name is the ingredient itself, including any prep notes ("garlic, minced", "yellow onion, diced")
- Do NOT include the amount or unit inside the name field

Also include estimated nutrition for the FULL recipe (total, not per-serving):
"nutrition": {{
  "calories": 1800,
  "protein_g": 80,
  "carbs_g": 200,
  "fat_g": 70,
  "fiber_g": 18,
  "sugar_g": 12,
  "sodium_mg": 2400
}}

Nutrition values must be whole numbers. Estimate based on the ingredients listed.

Valid category values (pick the single most fitting one):
breakfast, brunch, lunch, dinner, appetizer, side, soup, salad, poultry, beef, pork, seafood, pasta, vegetarian, vegan, dessert, snack, drinks, other"""

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=2048,
        messages=[{"role": "user", "content": prompt}]
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    return json.loads(raw)


def _call_claude_import_recipe(source_url, page_text):
    """Extract a recipe from scraped page text using Claude."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    prompt = f"""Extract the recipe from the following web page content.
Source URL: {source_url}

Page content:
{page_text[:8000]}

Return ONLY a valid JSON object in this exact format — no explanation, no markdown:
{{
  "name": "Recipe name",
  "prepTime": "15 minutes",
  "cookTime": "30 minutes",
  "servings": 4,
  "category": "dinner",
  "complexity": "medium",
  "ingredients": [
    {{ "amount": 200, "unit": "g", "name": "pasta" }},
    {{ "amount": 2, "unit": "cloves", "name": "garlic, minced" }},
    {{ "amount": null, "unit": null, "name": "salt to taste" }}
  ],
  "steps": ["Step 1.", "Step 2."],
  "tags": ["tag1", "tag2"]
}}

complexity must be exactly one of: "easy", "medium", "advanced". Estimate based on the recipe's techniques and number of components.

Ingredient rules:
- amount must be a number (use decimals like 0.5 instead of fractions) or null for "to taste" / "a pinch" type entries
- unit must be a short string (e.g. "g", "kg", "ml", "L", "cup", "cups", "tbsp", "tsp", "oz", "lb", "pinch", "dash", "cloves", "slices", "can", "bottle") or null when the count alone is enough (e.g. "2 large eggs")
- name is the ingredient itself, including any prep notes ("garlic, minced", "yellow onion, diced")
- Do NOT include the amount or unit inside the name field

Also include estimated nutrition for the FULL recipe (total, not per-serving):
"nutrition": {{
  "calories": 1800,
  "protein_g": 80,
  "carbs_g": 200,
  "fat_g": 70,
  "fiber_g": 18,
  "sugar_g": 12,
  "sodium_mg": 2400
}}

Nutrition values must be whole numbers. Estimate based on the ingredients listed.

Valid category values (pick the single most fitting one):
breakfast, brunch, lunch, dinner, appetizer, side, soup, salad, poultry, beef, pork, seafood, pasta, vegetarian, vegan, dessert, snack, drinks, other

If no recipe can be found in the content, return: {{"error": "No recipe found"}}"""

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=2048,
        messages=[{"role": "user", "content": prompt}]
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    data = json.loads(raw)
    if 'error' in data:
        raise ValidationError(f"Could not extract recipe from URL: {data['error']}")
    return data


def _call_claude_calculate_nutrition(recipe, ingredients):
    """
    Estimate nutrition for the entire recipe given its ingredients.
    Returns a dict with calories/macros, or raises if the model can't comply.
    """
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    # Render ingredients as a simple list for the prompt
    rendered = []
    for ing in ingredients:
        amt  = ing.get('amount')
        unit = ing.get('unit')
        name = ing.get('name', '')
        parts = []
        if amt is not None:
            parts.append(str(amt))
        if unit:
            parts.append(unit)
        parts.append(name)
        rendered.append('- ' + ' '.join(parts))

    servings = recipe.get('servings') or 1

    prompt = f"""Estimate the nutrition for this recipe (full recipe total, not per-serving).

Recipe: {recipe.get('name', 'Recipe')}
Servings: {servings}
Ingredients:
{chr(10).join(rendered)}

Return ONLY a valid JSON object — no explanation, no markdown:
{{
  "calories": 1800,
  "protein_g": 80,
  "carbs_g": 200,
  "fat_g": 70,
  "fiber_g": 18,
  "sugar_g": 12,
  "sodium_mg": 2400
}}

All values must be whole numbers (no decimals). These are estimates based on standard ingredient values."""

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=512,
        messages=[{"role": "user", "content": prompt}]
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    return json.loads(raw)

# ─── RECIPE BUILDERS ───────────────────────────────────────────────────────────

def _build_manual_recipe(user_id, body):
    now = datetime.now(timezone.utc).isoformat()
    raw_cat = (body.get('category') or 'other').lower().strip()
    return {
        'userId':      user_id,
        'recipeId':    str(uuid.uuid4()),
        'name':        body['name'].strip(),
        'type':        'manual',
        'category':    raw_cat if raw_cat in VALID_CATEGORIES else 'other',
        'complexity':  _normalise_complexity(body.get('complexity')),
        'prepTime':    body.get('prepTime', ''),
        'cookTime':    body.get('cookTime', ''),
        'servings':    body.get('servings', 1),
        'ingredients': _normalise_ingredients(body.get('ingredients', [])),
        'steps':       body.get('steps', []),
        'tags':        body.get('tags', []),
        'collections': body.get('collections', []),
        'notes':       body.get('notes', ''),
        'isFavorite':  False,
        'rating':      None,
        'sourceUrl':   None,
        'nutrition':   None,                 # populated later via /nutrition endpoint
        'createdAt':   now,
        'updatedAt':   now,
        'lastMadeAt':  None
    }


def _build_bookmarked_recipe(user_id, body):
    now = datetime.now(timezone.utc).isoformat()
    return {
        'userId':      user_id,
        'recipeId':    str(uuid.uuid4()),
        'name':        body['name'].strip(),
        'type':        'bookmarked',
        'category':    None,
        'prepTime':    None,
        'cookTime':    None,
        'servings':    None,
        'ingredients': [],
        'steps':       [],
        'tags':        body.get('tags', []),
        'collections': body.get('collections', []),
        'notes':       body.get('notes', ''),
        'isFavorite':  False,
        'rating':      None,
        'sourceUrl':   body['sourceUrl'].strip(),
        'createdAt':   now,
        'updatedAt':   now,
        'lastMadeAt':  None
    }


def _build_imported_recipe(user_id, body):
    """
    Fetch page content and extract recipe using Claude.

    Strategy by platform:
    - TikTok:   oEmbed API returns the caption as JSON (no auth needed)
    - Instagram / YouTube: blocked or require auth — return a clear error
    - Everything else: fetch the HTML and extract readable text + meta tags
    """
    import re
    import urllib.request
    import urllib.parse

    source_url = body['sourceUrl'].strip()
    lower_url  = source_url.lower()

    # ── TikTok ──────────────────────────────────────────────────────────────────
    if 'tiktok.com' in lower_url or 'vm.tiktok.com' in lower_url:
        try:
            oembed_url = 'https://www.tiktok.com/oembed?url=' + urllib.parse.quote(source_url, safe='')
            req = urllib.request.Request(oembed_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode('utf-8'))
            # oEmbed returns {"title": "<caption text>", "author_name": "...", ...}
            caption = data.get('title', '').strip()
            if not caption:
                raise ValidationError(
                    "Couldn't read this TikTok caption. The video may be private or the link may have expired."
                )
            page_text = f"TikTok video by @{data.get('author_name', 'unknown')}\n\nCaption: {caption}"
        except ValidationError:
            raise
        except Exception as e:
            raise ValidationError(f"Couldn't fetch TikTok data: {str(e)}")

    # ── Instagram / Facebook ─────────────────────────────────────────────────────
    elif 'instagram.com' in lower_url or 'facebook.com' in lower_url or 'fb.watch' in lower_url:
        raise ValidationError(
            "Instagram and Facebook block automatic recipe import. "
            "Save it as a link instead, or add the recipe manually."
        )

    # ── YouTube ──────────────────────────────────────────────────────────────────
    elif 'youtube.com' in lower_url or 'youtu.be' in lower_url:
        raise ValidationError(
            "YouTube video descriptions can't be fetched automatically. "
            "Save it as a link instead, or copy the recipe text and add it manually."
        )

    # ── Standard recipe websites ─────────────────────────────────────────────────
    else:
        try:
            req = urllib.request.Request(
                source_url,
                headers={
                    'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)',
                    'Accept': 'text/html,application/xhtml+xml',
                }
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw_html = resp.read().decode('utf-8', errors='ignore')

            # Pull meta description / og:description first — usually cleanest
            meta_desc = ''
            m = re.search(r'<meta[^>]+(?:name=["\']description["\']|property=["\']og:description["\'])[^>]+content=["\']([^"\']+)["\']', raw_html, re.IGNORECASE)
            if not m:
                m = re.search(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:name=["\']description["\']|property=["\']og:description["\'])', raw_html, re.IGNORECASE)
            if m:
                meta_desc = m.group(1).strip()

            # Strip tags and collapse whitespace for full page text
            page_text = re.sub(r'<script[^>]*>.*?</script>', ' ', raw_html, flags=re.DOTALL | re.IGNORECASE)
            page_text = re.sub(r'<style[^>]*>.*?</style>',  ' ', page_text,  flags=re.DOTALL | re.IGNORECASE)
            page_text = re.sub(r'<[^>]+>', ' ', page_text)
            page_text = re.sub(r'\s+', ' ', page_text).strip()

            # Prepend meta description so Claude sees it prominently
            if meta_desc:
                page_text = f"Page description: {meta_desc}\n\n{page_text}"

            if len(page_text) < 100:
                raise ValidationError(
                    "Not enough content could be extracted from this URL. "
                    "The site may require a login or block automated access."
                )

        except ValidationError:
            raise
        except Exception as e:
            raise ValidationError(f"Could not fetch this URL: {str(e)}")

    recipe = _call_claude_import_recipe(source_url, page_text)

    now = datetime.now(timezone.utc).isoformat()
    raw_cat = (recipe.get('category') or 'other').lower().strip()
    return {
        'userId':      user_id,
        'recipeId':    str(uuid.uuid4()),
        'name':        recipe.get('name', body.get('name', 'Imported Recipe')).strip(),
        'type':        'imported',
        'category':    raw_cat if raw_cat in VALID_CATEGORIES else 'other',
        'complexity':  _normalise_complexity(recipe.get('complexity')),
        'prepTime':    recipe.get('prepTime', ''),
        'cookTime':    recipe.get('cookTime', ''),
        'servings':    recipe.get('servings', 1),
        'ingredients': _normalise_ingredients(recipe.get('ingredients', [])),
        'steps':       recipe.get('steps', []),
        'tags':        recipe.get('tags', []),
        'collections': body.get('collections', []),
        'notes':       body.get('notes', ''),
        'isFavorite':  False,
        'rating':      None,
        'sourceUrl':   body['sourceUrl'].strip(),
        'nutrition':   _normalise_nutrition(recipe.get('nutrition')),
        'createdAt':   now,
        'updatedAt':   now,
        'lastMadeAt':  None
    }

# ─── INGREDIENT NORMALISATION ──────────────────────────────────────────────────

def _normalise_unit(candidate):
    """Map a unit string to its canonical short form, or None if not recognised."""
    if not candidate:
        return None
    c = str(candidate).strip().lower().rstrip('.')
    if c in UNIT_ALIASES:
        return UNIT_ALIASES[c]
    # Already canonical (no aliasing needed) — accept as-is up to a sane length
    if 1 <= len(c) <= 20:
        # Preserve original casing for canonical 'L' (liters) since it's commonly uppercase
        return 'L' if c == 'l' else c
    return None


def _parse_ingredient_string(raw):
    """
    Parse a free-form string like "2 tbsp olive oil" into structured fields.
    Used for legacy data; new entries arrive pre-structured.
    Returns amount as Decimal (DynamoDB-safe).
    """
    import re

    s = (raw or '').strip()
    if not s:
        return {'amount': None, 'unit': None, 'name': ''}

    # Stuck unit: "200g pasta"
    stuck = re.match(r'^(\d+\.?\d*)([a-zA-Z]+)\s+(.*)$', s)
    if stuck:
        amount = _parse_amount(stuck.group(1))
        unit   = _normalise_unit(stuck.group(2))
        name   = stuck.group(3).strip()
        if amount is not None and unit:
            return {'amount': amount, 'unit': unit, 'name': name}

    # Leading number: integer, decimal, fraction "1/2", or mixed "1 1/2"
    num_match = re.match(r'^(\d+\s+\d+/\d+|\d+/\d+|\d+\.?\d*)\s+(.*)$', s)
    if not num_match:
        return {'amount': None, 'unit': None, 'name': s}

    amount = _parse_amount(num_match.group(1))
    rest   = num_match.group(2)
    if amount is None:
        return {'amount': None, 'unit': None, 'name': s}

    # Try the next token as a unit
    parts = rest.split(None, 1)
    if len(parts) == 2:
        candidate, name = parts
        unit = _normalise_unit(candidate)
        if unit:
            return {'amount': amount, 'unit': unit, 'name': name.strip()}

    return {'amount': amount, 'unit': None, 'name': rest.strip()}


def _parse_amount(s):
    """Parse '1 1/2', '1/2', '1.5', '2' → Decimal. Returns None on failure."""
    import re
    s = s.strip()
    try:
        mixed = re.match(r'^(\d+)\s+(\d+)/(\d+)$', s)
        if mixed:
            whole = Decimal(mixed.group(1))
            num   = Decimal(mixed.group(2))
            den   = Decimal(mixed.group(3))
            return whole + num / den
        frac = re.match(r'^(\d+)/(\d+)$', s)
        if frac:
            return Decimal(frac.group(1)) / Decimal(frac.group(2))
        return Decimal(s)
    except (ValueError, ArithmeticError):
        return None


def _normalise_ingredient(raw):
    """
    Coerce any incoming ingredient (legacy string, dict, or partial dict) into
    canonical {amount, unit, name} form. Used both on write (validation) and
    on read (legacy data normalisation).

    `amount` is stored as Decimal — DynamoDB rejects Python floats. The read
    path in shared.py converts Decimal back to int/float before sending to the
    client.
    """
    if isinstance(raw, str):
        return _parse_ingredient_string(raw)
    if isinstance(raw, dict):
        amount = raw.get('amount')
        if amount is not None:
            try:
                # Round-trip via str() to avoid binary-float precision issues
                # like Decimal(0.1) producing 0.1000000000000000055511151231...
                amount = Decimal(str(amount))
            except (TypeError, ValueError, ArithmeticError):
                amount = None
        unit = _normalise_unit(raw.get('unit')) if raw.get('unit') else None
        name = (raw.get('name') or '').strip()
        return {'amount': amount, 'unit': unit, 'name': name}
    # Unknown shape — coerce to string
    return {'amount': None, 'unit': None, 'name': str(raw).strip()}


def _normalise_ingredients(items):
    """
    Normalise a list of mixed-shape ingredients. Drops entries with no name —
    DynamoDB rejects empty strings inside nested maps, and an ingredient
    without a name is meaningless anyway.
    """
    if not items:
        return []
    out = []
    for raw in items:
        norm = _normalise_ingredient(raw)
        if norm['name']:
            out.append(norm)
    return out


NUTRITION_FIELDS = ('calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sugar_g', 'sodium_mg')


def _normalise_nutrition(raw):
    """
    Coerce a raw nutrition dict into our canonical shape, or return None if
    the input doesn't look like valid nutrition data. All values are stored
    as whole numbers (Decimal) since they're estimates anyway.
    """
    if not isinstance(raw, dict):
        return None
    out = {}
    for field in NUTRITION_FIELDS:
        val = raw.get(field)
        if val is None:
            return None  # incomplete data — drop the whole thing
        try:
            out[field] = Decimal(str(int(round(float(val)))))
        except (TypeError, ValueError, ArithmeticError):
            return None
    return out


def _normalise_complexity(raw):
    """Coerce a complexity string to a valid value, or None if not set/recognised."""
    if not raw:
        return None
    cx = str(raw).lower().strip()
    return cx if cx in VALID_COMPLEXITY else None


def _normalise_recipe_for_response(recipe):
    """
    Normalises a recipe just before returning it to the client.
    Currently only touches ingredients; safe to call on any recipe shape.
    """
    if not recipe:
        return recipe
    if 'ingredients' in recipe:
        recipe['ingredients'] = _normalise_ingredients(recipe.get('ingredients', []))
    return recipe


def _to_dynamo_safe(obj):
    """
    Recursively convert any Python float to Decimal — DynamoDB rejects floats
    anywhere in the document (including nested dicts and lists). Other types
    pass through unchanged. Booleans must be checked BEFORE int because in
    Python `bool` is a subclass of `int`.
    """
    if isinstance(obj, bool):
        return obj
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: _to_dynamo_safe(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_dynamo_safe(v) for v in obj]
    return obj


# ─── DATA HELPERS ──────────────────────────────────────────────────────────────

def _get_recipe_or_404(user_id, recipe_id):
    table    = recipes_table()
    response = table.get_item(Key={'userId': user_id, 'recipeId': recipe_id})
    recipe   = response.get('Item')
    if not recipe:
        raise NotFoundError(f"Recipe {recipe_id} not found")
    return recipe


def _get_inventory_names(user_id):
    table    = inventory_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    return [item.get('name', '') for item in response.get('Items', []) if item.get('name')]


def _validate_required(body, required_fields):
    missing = required_fields - set(body.keys())
    if missing:
        raise ValidationError(f"Missing required fields: {', '.join(sorted(missing))}")
