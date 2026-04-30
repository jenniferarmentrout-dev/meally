import json
import uuid
from datetime import datetime, timezone, timedelta
import anthropic
from shared import (
    handle_errors, require_user_id, get_user_or_404, is_gold,
    meal_plans_table, shopping_list_table, meal_history_table, inventory_table,
    get_anthropic_api_key,
    success, created, no_content, error,
    parse_body, get_path_param,
    ValidationError, NotFoundError, SubscriptionError
)

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

# Calendar week is Sunday → Saturday. Sunday meal-prep is the most common
# planning pattern for our audience, so generating Sunday gives a fresh full week.
WEEK_DAYS_IN_ORDER = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
VALID_DAY_NAMES    = set(WEEK_DAYS_IN_ORDER)

# Per-tier maximum days a generated plan can cover.
MAX_DAYS_FREE = 3
MAX_DAYS_GOLD = 7

VALID_SLOTS = {'breakfast', 'lunch', 'dinner'}

VALID_MOODS = {
    'comforting', 'light', 'quick', 'hearty',
    'indulgent', 'spicy', 'fancy', 'simple',
    'adventurous',
}

VALID_CUISINES = {
    'italian', 'mexican', 'american', 'french', 'mediterranean',
    'indian', 'japanese', 'chinese', 'thai', 'korean',
    'vietnamese', 'greek', 'spanish', 'middle eastern', 'turkish',
    'moroccan', 'lebanese', 'caribbean', 'brazilian', 'german',
    'british', 'irish', 'eastern european', 'african', 'peruvian',
    'asian',
}

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/meal-plans/current':
        if method == 'GET': return get_meal_plan(event)
        if method == 'PUT': return update_meal_plan(event)

    if path == '/meal-plans/generate':
        if method == 'POST': return generate_meal_plan(event)

    if path == '/meal-plans/current/days/{day}':
        if method == 'PUT': return regenerate_day(event)

    if path == '/meal-plans/suggestions':
        if method == 'POST': return suggest_meals(event)

    return error("Route not found", 404)

# ─── GET /meal-plans/current ───────────────────────────────────────────────────

def get_meal_plan(event):
    """Returns the user's current meal plan."""
    user_id = require_user_id(event)
    table = meal_plans_table()

    response = table.get_item(Key={'userId': user_id, 'planId': 'CURRENT'})
    plan = response.get('Item')

    if not plan:
        return success(None)

    return success(plan)

# ─── POST /meal-plans/generate ─────────────────────────────────────────────────

def generate_meal_plan(event):
    """
    Generates a new meal plan using Claude.

    The plan starts from TODAY and runs to the end of the current calendar
    week (Sun–Sat shape). It's capped at 3 days for Free / 7 for Gold —
    whichever is smaller. So the closer to Saturday a user generates, the
    fewer days are planned. The new week begins fresh on Sunday.

    Meal slots come from user preferences (mealSlots). Default is ['dinner'].
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)
    body    = parse_body(event)

    gold = is_gold(user)
    days = _planned_days(gold)

    prefs = user.get('preferences', {})

    # Resolve meal slots from user preferences
    raw_slots  = prefs.get('mealSlots', ['dinner'])
    meal_slots = [s for s in raw_slots if s in VALID_SLOTS] or ['dinner']

    # Free tier: only 1 slot allowed
    if not gold and len(meal_slots) > 1:
        meal_slots = [meal_slots[0]]

    # Gold-only generation options
    mood            = None
    cuisine         = None
    waste_reduction = False

    if gold:
        mood            = body.get('mood', '').lower() or None
        cuisine         = body.get('cuisine', '').lower() or None
        waste_reduction = bool(body.get('wasteReduction', False))

        if mood and mood not in VALID_MOODS:
            raise ValidationError(f"Invalid mood. Valid options: {', '.join(sorted(VALID_MOODS))}")
        if cuisine and cuisine not in VALID_CUISINES:
            raise ValidationError(f"Invalid cuisine. Valid options: {', '.join(sorted(VALID_CUISINES))}")

    # Archive current plan before replacing
    _archive_current_plan(user_id)

    # Fetch context for Claude
    inventory      = _get_inventory_names(user_id)
    meal_history   = _get_recent_meal_names(user_id)
    household_size = user.get('householdSize', 2)

    # Generate
    day_meals, shopping_items = _call_claude_generate(
        days=days,
        slots=meal_slots,
        prefs=prefs,
        inventory=inventory,
        meal_history=meal_history,
        household_size=household_size,
        mood=mood,
        cuisine=cuisine,
        waste_reduction=waste_reduction
    )

    # Build and save plan
    now  = datetime.now(timezone.utc).isoformat()
    plan = {
        'userId':        user_id,
        'planId':        'CURRENT',
        'weekStartDate': _this_sunday(),
        'days':          days,
        'mealSlots':     meal_slots,
        'createdAt':     now,
        'updatedAt':     now,
    }
    for day in days:
        plan[day] = day_meals.get(day, {})

    meal_plans_table().put_item(Item=plan)
    _replace_plan_shopping_list(user_id, shopping_items)

    return created(plan)

# ─── PUT /meal-plans/current ───────────────────────────────────────────────────

def update_meal_plan(event):
    """
    Manually update one or more days.
    Body: { "monday": { "dinner": "Pasta Primavera" }, "wednesday": { "lunch": "Fish Tacos" } }
    """
    user_id = require_user_id(event)
    body    = parse_body(event)

    all_days = VALID_DAY_NAMES
    updates  = {k: v for k, v in body.items() if k in all_days and isinstance(v, dict)}

    if not updates:
        raise ValidationError("No valid day fields provided")

    table    = meal_plans_table()
    response = table.get_item(Key={'userId': user_id, 'planId': 'CURRENT'})
    if not response.get('Item'):
        raise NotFoundError("No current meal plan found")

    expression_parts  = []
    expression_values = {}
    expression_names  = {}

    for day, meals in updates.items():
        expression_parts.append(f"#attr_{day} = :val_{day}")
        expression_values[f":val_{day}"] = meals
        expression_names[f"#attr_{day}"] = day

    expression_parts.append("#attr_updatedAt = :val_updatedAt")
    expression_values[":val_updatedAt"] = datetime.now(timezone.utc).isoformat()
    expression_names["#attr_updatedAt"] = "updatedAt"

    table.update_item(
        Key={'userId': user_id, 'planId': 'CURRENT'},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=expression_values,
        ExpressionAttributeNames=expression_names
    )

    updated = meal_plans_table().get_item(Key={'userId': user_id, 'planId': 'CURRENT'})
    return success(updated['Item'])

# ─── PUT /meal-plans/current/days/{day} ───────────────────────────────────────

def regenerate_day(event):
    """
    Gold only. Regenerates a single meal slot for a day.
    Body: { "slot": "dinner" }  (defaults to "dinner" if omitted)
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Regenerating a single day requires a Meally Gold subscription")

    day  = get_path_param(event, 'day').lower()
    body = parse_body(event)
    slot = body.get('slot', 'dinner').lower()

    if day not in VALID_DAY_NAMES:
        raise ValidationError(f"Invalid day: {day}")
    if slot not in VALID_SLOTS:
        raise ValidationError(f"Invalid slot. Must be one of: breakfast, lunch, dinner")

    response = meal_plans_table().get_item(Key={'userId': user_id, 'planId': 'CURRENT'})
    plan     = response.get('Item')
    if not plan:
        raise NotFoundError("No current meal plan found")

    # Build avoid list from all current meals + history
    current_meals = []
    for d in WEEK_DAYS_IN_ORDER:
        day_data = plan.get(d, {})
        if isinstance(day_data, dict):
            current_meals.extend(v for v in day_data.values() if v)
        elif isinstance(day_data, str) and day_data:
            current_meals.append(day_data)

    meal_history = _get_recent_meal_names(user_id)
    avoid_meals  = list(set(current_meals + meal_history))

    prefs     = user.get('preferences', {})
    inventory = _get_inventory_names(user_id)

    new_meal = _call_claude_regenerate_slot(
        day=day,
        slot=slot,
        avoid_meals=avoid_meals,
        prefs=prefs,
        inventory=inventory
    )

    # Patch just that slot within the day's object
    existing_day = plan.get(day, {})
    if not isinstance(existing_day, dict):
        existing_day = {}
    existing_day[slot] = new_meal

    meal_plans_table().update_item(
        Key={'userId': user_id, 'planId': 'CURRENT'},
        UpdateExpression="SET #day = :meals, updatedAt = :now",
        ExpressionAttributeValues={
            ':meals': existing_day,
            ':now':   datetime.now(timezone.utc).isoformat(),
        },
        ExpressionAttributeNames={'#day': day}
    )

    return success({'day': day, 'slot': slot, 'meal': new_meal})

# ─── POST /meal-plans/suggestions ──────────────────────────────────────────────

def suggest_meals(event):
    """
    "What can I make tonight?" — returns a list of meal ideas tailored to the
    user's pantry, time budget, and preferences.

    Free users get 3 suggestions, Gold users get 8.

    Body (all optional):
      timeBudgetMinutes:  10 / 20 / 30 / 45 / 60 / 90 / 120
      mood:               one of VALID_MOODS
      mealSlot:           "breakfast" / "lunch" / "dinner"  (defaults to current time of day)
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)
    body    = parse_body(event)

    time_budget = body.get('timeBudgetMinutes')
    mood        = (body.get('mood') or '').lower().strip() or None
    meal_slot   = (body.get('mealSlot') or '').lower().strip() or None

    if mood and mood not in VALID_MOODS:
        raise ValidationError(f"mood must be one of: {', '.join(sorted(VALID_MOODS))}")
    if meal_slot and meal_slot not in VALID_SLOTS:
        raise ValidationError(f"mealSlot must be one of: {', '.join(sorted(VALID_SLOTS))}")
    if time_budget is not None:
        try:
            time_budget = int(time_budget)
        except (ValueError, TypeError):
            raise ValidationError("timeBudgetMinutes must be a number")

    prefs       = user.get('preferences', {})
    household   = user.get('householdSize', 2)
    inventory   = _get_inventory_with_expiry(user_id)
    history     = _get_recent_meal_names(user_id, limit=20)
    suggestion_count = 8 if is_gold(user) else 3

    suggestions = _call_claude_suggest_meals(
        prefs=prefs,
        household_size=household,
        inventory=inventory,
        meal_history=history,
        time_budget=time_budget,
        mood=mood,
        meal_slot=meal_slot,
        count=suggestion_count,
    )
    return success({'suggestions': suggestions, 'count': len(suggestions)})

# ─── CLAUDE HELPERS ────────────────────────────────────────────────────────────

def _call_claude_generate(days, slots, prefs, inventory, meal_history,
                           household_size, mood, cuisine, waste_reduction):
    """Call Claude to generate meals for each day/slot and a shopping list."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    repeat_pref = prefs.get('mealRepeatPreference', 'some_variety')
    history_instruction = {
        'avoid_repeats': "Do not repeat any meal from the recent history.",
        'some_variety':  "Try to avoid repeating meals from the recent history, but it's okay if a popular one repeats.",
        'no_preference': "Meal history is provided for reference only — repeats are fine."
    }.get(repeat_pref, "")

    mood_instruction    = f"The meal plan should feel {mood}." if mood else ""
    cuisine_instruction = f"Focus the meal plan on {cuisine} cuisine." if cuisine else ""
    waste_instruction   = "Prioritise using ingredients already in the inventory. Minimise new shopping items." if waste_reduction else ""

    days_label  = ", ".join(d.capitalize() for d in days)
    slots_label = ", ".join(slots)

    # Build the expected JSON structure example
    slot_example = {slot: f"{slot.capitalize()} meal name" for slot in slots}
    day_example  = {day: slot_example for day in days}
    example_json = json.dumps({**day_example, "shopping_list": [
        {"name": "Chicken breast", "category": "meat"},
        {"name": "Broccoli", "category": "produce"}
    ]}, indent=2)

    prompt = f"""You are a meal planning assistant. Generate a meal plan for: {days_label}.
Plan these meal slots each day: {slots_label}.

Household size: {household_size} people
Dietary restrictions: {', '.join(prefs.get('dietaryRestrictions', [])) or 'none'}
Cuisine preferences: {', '.join(prefs.get('cuisinePreferences', [])) or 'no preference'}
Foods to avoid: {', '.join(prefs.get('dislikes', [])) or 'none'}
Cooking skill: {prefs.get('cookingSkillLevel', 'intermediate')}
Max cook time per meal: {prefs.get('avgCookTimeMinutes', 30)} minutes

{mood_instruction}
{cuisine_instruction}
{waste_instruction}

Current inventory: {', '.join(inventory) if inventory else 'none'}
Recent meal history: {', '.join(meal_history) if meal_history else 'none'}
{history_instruction}

Return ONLY a valid JSON object in this exact format — no explanation, no markdown:
{example_json}

Rules:
- Meal names should be clear and simple (e.g. "Avocado Toast", "Spaghetti Bolognese")
- Breakfast meals should be appropriate for morning (e.g. oats, eggs, toast, smoothies)
- Lunch meals should be lighter than dinner (e.g. salads, sandwiches, soups, wraps)
- The shopping_list should include only items NOT already in the inventory
- Scale shopping quantities for {household_size} people
- Each shopping list item must have a "name" and a "category"
- Valid categories: produce, meat, seafood, dairy, bakery, frozen, pantry, beverages, snacks, other"""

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

    # Extract day→slot meals
    day_meals = {}
    for day in days:
        day_data = data.get(day, {})
        if isinstance(day_data, dict):
            day_meals[day] = {slot: day_data.get(slot, '') for slot in slots}
        else:
            day_meals[day] = {slots[0]: str(day_data)} if day_data else {}

    # Normalise shopping list
    valid_categories = {
        'produce', 'meat', 'seafood', 'dairy', 'bakery',
        'frozen', 'pantry', 'beverages', 'snacks', 'other'
    }
    raw_list     = data.get('shopping_list', [])
    shopping_list = []
    for entry in raw_list:
        if isinstance(entry, dict):
            name = str(entry.get('name', '')).strip()
            cat  = str(entry.get('category', 'other')).lower().strip()
            if not name:
                continue
            shopping_list.append({
                'name':     name,
                'category': cat if cat in valid_categories else 'other'
            })
        elif isinstance(entry, str) and entry.strip():
            shopping_list.append({'name': entry.strip(), 'category': 'other'})

    return day_meals, shopping_list


def _call_claude_regenerate_slot(day, slot, avoid_meals, prefs, inventory):
    """Call Claude to generate a single replacement meal for a specific slot."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    slot_context = {
        'breakfast': 'a morning breakfast dish (e.g. eggs, oats, toast, smoothie bowl)',
        'lunch':     'a lunch dish (e.g. salad, sandwich, soup, wrap)',
        'dinner':    'a dinner dish (e.g. pasta, stir-fry, roast, curry)',
    }.get(slot, 'a meal')

    prompt = f"""You are a meal planning assistant. Suggest ONE meal for {day.capitalize()} {slot}.
The meal should be {slot_context}.

Dietary restrictions: {', '.join(prefs.get('dietaryRestrictions', [])) or 'none'}
Foods to avoid: {', '.join(prefs.get('dislikes', [])) or 'none'}
Cooking skill: {prefs.get('cookingSkillLevel', 'intermediate')}
Max cook time: {prefs.get('avgCookTimeMinutes', 30)} minutes
Current inventory: {', '.join(inventory) if inventory else 'none'}

Do NOT suggest any of these meals: {', '.join(avoid_meals) if avoid_meals else 'none'}

Return ONLY the meal name as plain text — no explanation, no punctuation."""

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=64,
        messages=[{"role": "user", "content": prompt}]
    )

    return message.content[0].text.strip()


def _call_claude_suggest_meals(prefs, household_size, inventory, meal_history,
                                time_budget, mood, meal_slot, count):
    """
    Generate `count` short meal suggestions tailored to what's on hand.
    Returns a list of dicts: {name, blurb, estimatedTime, usesPantryItems, missingItems}.
    """
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    # Prefer items that are expiring soon — surface them in the prompt
    if inventory:
        pantry_lines = []
        for it in inventory:
            line = f"- {it['name']}"
            if it.get('expiryDate'):
                line += f"  (expires {it['expiryDate']})"
            pantry_lines.append(line)
        pantry_block = "\n".join(pantry_lines)
    else:
        pantry_block = "(none — pantry is empty or not tracked)"

    constraints = []
    if meal_slot:
        constraints.append(f"This is for {meal_slot}.")
    if time_budget:
        constraints.append(f"Maximum total time (prep + cook): {time_budget} minutes.")
    if mood:
        constraints.append(f"Mood: {mood}.")
    constraints_block = "\n".join(constraints) if constraints else "(no specific constraints)"

    history_block = ", ".join(meal_history[:10]) if meal_history else "(none)"

    prompt = f"""Suggest {count} meal ideas the user could make right now from what's in their pantry.

Cooking for: {household_size} {('person' if household_size == 1 else 'people')}
Dietary restrictions: {', '.join(prefs.get('dietaryRestrictions', [])) or 'none'}
Foods to avoid: {', '.join(prefs.get('dislikes', [])) or 'none'}
Cooking skill: {prefs.get('cookingSkillLevel', 'intermediate')}
Recent meals to vary from: {history_block}

Pantry:
{pantry_block}

Constraints:
{constraints_block}

Rules:
- Lean heavily on the pantry items they ALREADY have. Prioritise meals where they need to buy little or nothing extra.
- If any pantry item is expiring soon, prefer suggestions that use it.
- Each suggestion should be different in style (variety across the {count}).
- estimatedTime is a human-readable STRING like "25 minutes" or "1 hour".
- estimatedTimeMinutes is an INTEGER total (e.g. 25, 60, 90) — used for sorting.
- complexity must be exactly one of: "easy", "medium", "advanced". Calibrate to the user's cooking skill —
  beginner users should mostly see "easy" picks; advanced users can see harder picks if appropriate.
- usesPantryItems lists ingredient names from their pantry that this meal uses (max 6).
- missingItems lists anything they'd likely need to buy (max 4). Empty array if nothing.

Return ONLY a valid JSON object — no markdown, no explanation:
{{
  "suggestions": [
    {{
      "name": "Garlic Butter Pasta",
      "blurb": "Quick weeknight pasta with toasted garlic and butter.",
      "estimatedTime": "20 minutes",
      "estimatedTimeMinutes": 20,
      "complexity": "easy",
      "usesPantryItems": ["pasta", "garlic", "butter"],
      "missingItems": ["fresh parsley"]
    }}
  ]
}}"""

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
    items = data.get('suggestions', [])

    # Sanitise — make sure each entry has the expected fields
    valid_complexity = {'easy', 'medium', 'advanced'}
    cleaned = []
    for it in items:
        if not isinstance(it, dict) or not it.get('name'):
            continue

        # Coerce estimatedTimeMinutes to an int (or None if Claude omits it)
        time_min = it.get('estimatedTimeMinutes')
        try:
            time_min = int(time_min) if time_min is not None else None
        except (TypeError, ValueError):
            time_min = None

        # Validate complexity, default to 'medium' if missing/invalid
        cx = str(it.get('complexity', '')).lower().strip()
        if cx not in valid_complexity:
            cx = 'medium'

        cleaned.append({
            'name':                 str(it.get('name', '')).strip(),
            'blurb':                str(it.get('blurb', '')).strip(),
            'estimatedTime':        str(it.get('estimatedTime', '')).strip(),
            'estimatedTimeMinutes': time_min,
            'complexity':           cx,
            'usesPantryItems':      [str(x) for x in (it.get('usesPantryItems') or []) if x],
            'missingItems':         [str(x) for x in (it.get('missingItems') or []) if x],
        })
    return cleaned[:count]

# ─── DATA HELPERS ──────────────────────────────────────────────────────────────

def _get_inventory_names(user_id):
    """Return a flat list of inventory item names for the user."""
    table    = inventory_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    return [item.get('name', '') for item in response.get('Items', []) if item.get('name')]


def _get_inventory_with_expiry(user_id):
    """
    Return inventory items as [{name, expiryDate}, ...]. Used by the
    "what can I make" prompt so Claude can prefer expiring items.
    """
    table    = inventory_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    out = []
    for item in response.get('Items', []):
        name = item.get('name')
        if not name:
            continue
        out.append({
            'name':       name,
            'expiryDate': item.get('expiryDate'),
        })
    return out


def _get_recent_meal_names(user_id, limit=30):
    """Return the most recent meal names from history (newest first)."""
    table    = meal_history_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id},
        ScanIndexForward=False,
        Limit=limit
    )
    return [item.get('mealName', '') for item in response.get('Items', []) if item.get('mealName')]


def _archive_current_plan(user_id):
    """Save current plan's meals to meal history before replacing it."""
    table    = meal_plans_table()
    response = table.get_item(Key={'userId': user_id, 'planId': 'CURRENT'})
    plan     = response.get('Item')
    if not plan:
        return

    history_table = meal_history_table()
    now           = datetime.now(timezone.utc)
    ttl_90_days   = int((now + timedelta(days=90)).timestamp())
    week_start    = plan.get('weekStartDate', now.date().isoformat())

    for day in DAYS_GOLD:
        day_data = plan.get(day)
        if not day_data:
            continue

        # Handle both new nested format and legacy string format
        if isinstance(day_data, dict):
            for slot, meal_name in day_data.items():
                if meal_name:
                    history_table.put_item(Item={
                        'userId':   user_id,
                        'mealDate': f"{week_start}#{day}#{slot}",
                        'mealName': meal_name,
                        'ttl':      ttl_90_days
                    })
        elif isinstance(day_data, str) and day_data:
            history_table.put_item(Item={
                'userId':   user_id,
                'mealDate': f"{week_start}#{day}#dinner",
                'mealName': day_data,
                'ttl':      ttl_90_days
            })


def _replace_plan_shopping_list(user_id, new_items):
    """
    Delete all plan-generated shopping list items and replace with new ones.
    Manually added items (addedBy = 'manual') are preserved.
    """
    table    = shopping_list_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    existing = response.get('Items', [])

    for item in existing:
        if item.get('addedBy') == 'plan':
            table.delete_item(Key={'userId': user_id, 'itemId': item['itemId']})

    now = datetime.now(timezone.utc).isoformat()
    for entry in new_items:
        table.put_item(Item={
            'userId':   user_id,
            'itemId':   str(uuid.uuid4()),
            'name':     entry['name'],
            'category': entry.get('category', 'other'),
            'checked':  False,
            'addedBy':  'plan',
            'addedAt':  now
        })


def _this_sunday():
    """
    Return the ISO date string for the Sunday that started the current week
    (Sun–Sat week shape). If today is Sunday, returns today.
    """
    today = datetime.now(timezone.utc).date()
    # Python's weekday(): Mon=0..Sun=6. Days back to Sunday = (weekday + 1) % 7.
    days_back = (today.weekday() + 1) % 7
    sunday = today - timedelta(days=days_back)
    return sunday.isoformat()


def _today_day_name():
    """Return today's day-of-week as a lowercase name, e.g. 'wednesday'."""
    today = datetime.now(timezone.utc).date()
    # Python's weekday(): 0=Mon..6=Sun. Map to our list (which starts on Sunday).
    name_by_python_idx = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    return name_by_python_idx[today.weekday()]


def _planned_days(gold: bool):
    """
    Returns the ordered list of day-of-week names to plan, starting from today
    and ending no later than Saturday (end of Sun-Sat week).

    Capped at the user's tier max:
      - Free: up to 3 days
      - Gold: up to 7 days  (which is also the maximum days remaining if today is Sunday)

    Examples (today shown):
      Sun + Gold  → [sun, mon, tue, wed, thu, fri, sat]
      Sun + Free  → [sun, mon, tue]
      Wed + Gold  → [wed, thu, fri, sat]
      Wed + Free  → [wed, thu, fri]
      Sat + Free  → [sat]
    """
    today_name = _today_day_name()
    today_idx  = WEEK_DAYS_IN_ORDER.index(today_name)
    rest_of_week = WEEK_DAYS_IN_ORDER[today_idx:]   # today through Saturday

    cap = MAX_DAYS_GOLD if gold else MAX_DAYS_FREE
    return rest_of_week[:cap]
