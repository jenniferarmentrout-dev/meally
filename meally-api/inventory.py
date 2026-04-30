import json
import uuid
import base64
from datetime import datetime, timezone, date, timedelta
from urllib import request as urllib_request
from shared import (
    handle_errors, require_user_id, get_user_or_404, is_gold,
    inventory_table, get_anthropic_api_key, clean_item,
    success, created, no_content, error,
    parse_body, get_path_param, get_query_param,
    ValidationError, NotFoundError, SubscriptionError
)
import anthropic

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

VALID_UNITS = {
    'units', 'g', 'kg', 'ml', 'l', 'oz', 'lb',
    'cups', 'tbsp', 'tsp', 'slices', 'bunch', 'bag', 'box', 'can', 'bottle', 'servings'
}

OPEN_FOOD_FACTS_URL = "https://world.openfoodfacts.org/api/v0/product/{barcode}.json"

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/inventory':
        if method == 'GET':  return get_inventory(event)
        if method == 'POST': return add_item(event)

    if path == '/inventory/bulk':
        if method == 'POST': return add_bulk(event)

    if path == '/inventory/expiring':
        if method == 'GET': return get_expiring(event)

    if path == '/inventory/receipt':
        if method == 'POST': return scan_receipt(event)

    if path == '/inventory/photo':
        if method == 'POST': return snap_photo(event)

    if path == '/inventory/barcode/{barcode}':
        if method == 'GET': return lookup_barcode(event)

    if path == '/inventory/location/{location}':
        if method == 'GET': return get_by_location(event)

    if path == '/inventory/{itemId}':
        if method == 'PUT':    return update_item(event)
        if method == 'DELETE': return delete_item(event)

    return error("Route not found", 404)

# ─── GET /inventory ────────────────────────────────────────────────────────────

def get_inventory(event):
    """
    Gold only. Returns all inventory items for the user.
    Sorted by location, then shelf, then name.
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    table    = inventory_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])
    items.sort(key=lambda i: (
        i.get('location', 'other'),
        i.get('shelf', ''),
        i.get('name', '').lower()
    ))

    return success(items)

# ─── GET /inventory/location/{location} ───────────────────────────────────────

def get_by_location(event):
    """
    Gold only. Returns all inventory items in a specific location.
    Uses the userId-location GSI.
    """
    user_id  = require_user_id(event)
    _require_gold_user(user_id)

    location = (get_path_param(event, 'location') or '').strip().lower().replace('-', ' ')
    if not location:
        raise ValidationError("location is required")

    table    = inventory_table()
    response = table.query(
        IndexName='userId-location-index',
        KeyConditionExpression='userId = :uid AND #loc = :location',
        ExpressionAttributeValues={':uid': user_id, ':location': location},
        ExpressionAttributeNames={'#loc': 'location'}
    )
    items = response.get('Items', [])
    items.sort(key=lambda i: (i.get('shelf', ''), i.get('name', '').lower()))

    return success(items)

# ─── GET /inventory/expiring ───────────────────────────────────────────────────

def get_expiring(event):
    """
    Gold only. Returns items expiring within the next N days.
    Query param: ?days=3 (default 3)
    Uses the userId-expiryDate GSI. ISO date strings sort lexicographically.
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    days_ahead = int(get_query_param(event, 'days', '3'))
    if days_ahead < 1 or days_ahead > 30:
        raise ValidationError("days must be between 1 and 30")

    today      = date.today().isoformat()
    future     = (date.today() + timedelta(days=days_ahead)).isoformat()

    table    = inventory_table()
    response = table.query(
        IndexName='userId-expiryDate-index',
        KeyConditionExpression='userId = :uid AND expiryDate BETWEEN :today AND :future',
        ExpressionAttributeValues={
            ':uid':    user_id,
            ':today':  today,
            ':future': future
        }
    )
    items = response.get('Items', [])
    items.sort(key=lambda i: i.get('expiryDate', ''))

    return success(items)

# ─── POST /inventory ───────────────────────────────────────────────────────────

def add_item(event):
    """
    Gold only. Adds a single item to inventory.
    Body: {
      "name": "Butter",
      "location": "fridge",
      "shelf": "door",
      "quantity": 1,
      "unit": "units",
      "expiryDate": "2026-05-10",   (optional)
      "isStaple": false,             (optional)
      "lowStockThreshold": null      (optional)
    }
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    body = parse_body(event)
    item = _build_inventory_item(user_id, body)

    inventory_table().put_item(Item=clean_item(item))
    return created(item)

# ─── POST /inventory/bulk ──────────────────────────────────────────────────────

def add_bulk(event):
    """
    Gold only. Adds multiple items to inventory at once.
    Used after receipt scanning or photo snap confirmation.
    Body: {
      "items": [
        { "name": "Eggs", "quantity": 12, "unit": "units" },
        { "name": "Butter", "quantity": 1, "unit": "units" }
      ],
      "location": "fridge"   (applied to all items unless overridden per item)
    }
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    body     = parse_body(event)
    raw_items = body.get('items', [])
    if not raw_items or not isinstance(raw_items, list):
        raise ValidationError("items must be a non-empty list")

    default_location = body.get('location', 'other').strip().lower()
    if not default_location:
        raise ValidationError("location is required")

    table = inventory_table()
    saved = []

    for raw in raw_items:
        if not raw.get('name', '').strip():
            continue  # Skip blank entries
        if 'location' not in raw:
            raw['location'] = default_location
        item = _build_inventory_item(user_id, raw)
        table.put_item(Item=clean_item(item))
        saved.append(item)

    return created({'added': len(saved), 'items': saved})

# ─── PUT /inventory/{itemId} ───────────────────────────────────────────────────

def update_item(event):
    """
    Gold only. Updates an inventory item.
    Allowed fields: name, location, shelf, quantity, unit,
                    expiryDate, isStaple, lowStockThreshold
    """
    user_id = require_user_id(event)
    item_id = get_path_param(event, 'itemId')
    _require_gold_user(user_id)

    body = parse_body(event)

    allowed = {
        'name', 'location', 'shelf', 'quantity',
        'unit', 'expiryDate', 'isStaple', 'lowStockThreshold'
    }
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise ValidationError("No valid fields provided for update")

    if 'location' in updates and not str(updates['location']).strip():
        raise ValidationError("location cannot be empty")

    if 'unit' in updates and updates['unit'] not in VALID_UNITS:
        raise ValidationError(f"Invalid unit. Valid options: {', '.join(sorted(VALID_UNITS))}")

    _get_item_or_404(user_id, item_id)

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

    inventory_table().update_item(
        Key={'userId': user_id, 'itemId': item_id},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=expression_values,
        ExpressionAttributeNames=expression_names
    )

    updated = _get_item_or_404(user_id, item_id)
    return success(updated)

# ─── DELETE /inventory/{itemId} ───────────────────────────────────────────────

def delete_item(event):
    """Gold only. Removes an item from inventory."""
    user_id = require_user_id(event)
    item_id = get_path_param(event, 'itemId')
    _require_gold_user(user_id)

    _get_item_or_404(user_id, item_id)
    inventory_table().delete_item(Key={'userId': user_id, 'itemId': item_id})
    return no_content()

# ─── GET /inventory/barcode/{barcode} ─────────────────────────────────────────

def lookup_barcode(event):
    """
    Gold only. Looks up a product by barcode using Open Food Facts.
    Returns product info for the user to confirm before adding to inventory.
    Does NOT add the item — the app calls POST /inventory after confirmation.
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    barcode = get_path_param(event, 'barcode').strip()
    if not barcode.isdigit():
        raise ValidationError("barcode must contain only digits")

    url = OPEN_FOOD_FACTS_URL.format(barcode=barcode)
    try:
        req  = urllib_request.Request(url, headers={'User-Agent': 'Meally/1.0'})
        with urllib_request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode('utf-8'))
    except Exception as e:
        raise ValidationError(f"Barcode lookup failed: {str(e)}")

    if data.get('status') != 1:
        return success({'found': False, 'barcode': barcode})

    product = data.get('product', {})
    return success({
        'found':    True,
        'barcode':  barcode,
        'name':     product.get('product_name', ''),
        'brand':    product.get('brands', ''),
        'quantity': product.get('quantity', ''),
        'imageUrl': product.get('image_url', '')
    })

# ─── POST /inventory/receipt ───────────────────────────────────────────────────

def scan_receipt(event):
    """
    Gold only. Extracts items from a receipt photo using Claude Vision.
    Returns a list of extracted items for the user to confirm.
    The app then calls POST /inventory/bulk with confirmed items.
    Body: {
      "imageBase64": "<base64-encoded image>",
      "mediaType": "image/jpeg"   (or image/png)
    }
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    body       = parse_body(event)
    image_b64  = body.get('imageBase64', '').strip()
    media_type = body.get('mediaType', 'image/jpeg').strip()

    if not image_b64:
        raise ValidationError("imageBase64 is required")

    valid_media_types = {'image/jpeg', 'image/png', 'image/webp'}
    if media_type not in valid_media_types:
        raise ValidationError(f"mediaType must be one of: {', '.join(sorted(valid_media_types))}")

    # Validate base64 encoding
    try:
        base64.b64decode(image_b64, validate=True)
    except Exception:
        raise ValidationError("imageBase64 is not valid base64")

    extracted_items = _call_claude_receipt(image_b64, media_type)

    return success({
        'items': extracted_items,
        'count': len(extracted_items)
    })

# ─── POST /inventory/photo ────────────────────────────────────────────────────

def snap_photo(event):
    """
    Gold only. Identifies food items from a photo of a fridge, freezer,
    or pantry shelf using Claude Vision.
    Returns a list of identified items for the user to confirm.
    The app then calls POST /inventory/bulk with confirmed items.
    Body: {
      "imageBase64": "<base64-encoded image>",
      "mediaType": "image/jpeg",   (or image/png)
      "location": "fridge"         (applied to all identified items as default)
    }
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    body       = parse_body(event)
    image_b64  = body.get('imageBase64', '').strip()
    media_type = body.get('mediaType', 'image/jpeg').strip()
    location   = body.get('location', 'other').lower()

    if not image_b64:
        raise ValidationError("imageBase64 is required")

    valid_media_types = {'image/jpeg', 'image/png', 'image/webp'}
    if media_type not in valid_media_types:
        raise ValidationError(f"mediaType must be one of: {', '.join(sorted(valid_media_types))}")

    if not location:
        raise ValidationError("location is required")

    try:
        base64.b64decode(image_b64, validate=True)
    except Exception:
        raise ValidationError("imageBase64 is not valid base64")

    identified_items = _call_claude_photo_snap(image_b64, media_type, location)

    return success({
        'items':    identified_items,
        'count':    len(identified_items),
        'location': location
    })

# ─── CLAUDE HELPERS ────────────────────────────────────────────────────────────

def _call_claude_photo_snap(image_b64, media_type, location):
    """Use Claude Vision to identify food items from a shelf or fridge photo."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=1024,
        messages=[{
            "role": "user",
            "content": [
                {
                    "type": "image",
                    "source": {
                        "type":       "base64",
                        "media_type": media_type,
                        "data":       image_b64
                    }
                },
                {
                    "type": "text",
                    "text": f"""This is a photo of a {location}. Identify all visible food and grocery items.

Return ONLY a valid JSON array — no explanation, no markdown:
[
  {{ "name": "Whole milk", "quantity": 1, "unit": "units" }},
  {{ "name": "Cheddar cheese", "quantity": 1, "unit": "units" }}
]

Rules:
- Include every distinct food or grocery item you can identify
- Use clear, common names (e.g. "Whole milk" not "white liquid in jug")
- Estimate quantity if multiples of the same item are visible; default to 1 if unclear
- Default unit to "units" unless a quantity/weight is clearly visible on the packaging
- If you cannot identify any food items, return an empty array: []"""
                }
            ]
        }]
    )

    raw = message.content[0].text.strip()

    # Strip markdown code fences if present
    if "```" in raw:
        parts = raw.split("```")
        # parts[1] is the content inside the fences
        raw = parts[1] if len(parts) > 1 else raw
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    # Find JSON array bounds in case Claude added extra text
    start = raw.find('[')
    end   = raw.rfind(']')
    if start != -1 and end != -1 and end > start:
        raw = raw[start:end + 1]

    try:
        items = json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        print(f"[snap_photo] Claude returned non-JSON: {raw[:200]}")
        return []

    if not isinstance(items, list):
        return []

    cleaned = []
    for item in items:
        name = str(item.get('name', '')).strip()
        if not name:
            continue
        cleaned.append({
            'name':     name,
            'quantity': item.get('quantity', 1),
            'unit':     item.get('unit', 'units') if item.get('unit') in VALID_UNITS else 'units',
            'location': location
        })

    return cleaned


def _call_claude_receipt(image_b64, media_type):
    """Use Claude Vision to extract grocery items from a receipt image."""
    client = anthropic.Anthropic(api_key=get_anthropic_api_key())

    message = client.messages.create(
        model="claude-sonnet-4-5",
        max_tokens=1024,
        messages=[{
            "role": "user",
            "content": [
                {
                    "type": "image",
                    "source": {
                        "type":       "base64",
                        "media_type": media_type,
                        "data":       image_b64
                    }
                },
                {
                    "type": "text",
                    "text": """This is a grocery receipt. Extract all food and grocery items purchased.

Return ONLY a valid JSON array — no explanation, no markdown:
[
  { "name": "Whole milk", "quantity": 1, "unit": "units" },
  { "name": "Cheddar cheese", "quantity": 200, "unit": "g" }
]

Rules:
- Include only food and grocery items (skip non-food items like cleaning products unless clearly food-related)
- Use the product name as it appears on the receipt, cleaned up for readability
- Estimate quantity and unit from the receipt where possible; default to quantity 1, unit "units" if unclear
- If the image is not a receipt or no items can be found, return an empty array: []"""
                }
            ]
        }]
    )

    raw = message.content[0].text.strip()

    # Strip markdown code fences if present
    if "```" in raw:
        parts = raw.split("```")
        raw = parts[1] if len(parts) > 1 else raw
        if raw.startswith("json"):
            raw = raw[4:]
    raw = raw.strip()

    # Find JSON array bounds in case Claude added extra text
    start = raw.find('[')
    end   = raw.rfind(']')
    if start != -1 and end != -1 and end > start:
        raw = raw[start:end + 1]

    try:
        items = json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        print(f"[scan_receipt] Claude returned non-JSON: {raw[:200]}")
        return []

    if not isinstance(items, list):
        return []

    # Sanitise each item
    cleaned = []
    for item in items:
        name = str(item.get('name', '')).strip()
        if not name:
            continue
        cleaned.append({
            'name':     name,
            'quantity': item.get('quantity', 1),
            'unit':     item.get('unit', 'units') if item.get('unit') in VALID_UNITS else 'units'
        })

    return cleaned

# ─── ITEM BUILDER ──────────────────────────────────────────────────────────────

def _build_inventory_item(user_id, body):
    name = body.get('name', '').strip()
    if not name:
        raise ValidationError("name is required")

    location = body.get('location', 'other').strip().lower()
    if not location:
        raise ValidationError("location is required")

    unit = body.get('unit', 'units').lower()
    if unit not in VALID_UNITS:
        raise ValidationError(f"Invalid unit. Valid options: {', '.join(sorted(VALID_UNITS))}")

    now = datetime.now(timezone.utc).isoformat()
    return {
        'userId':             user_id,
        'itemId':             str(uuid.uuid4()),
        'name':               name,
        'location':           location,
        'shelf':              body.get('shelf', '').strip(),
        'quantity':           body.get('quantity', 1),
        'unit':               unit,
        'expiryDate':         body.get('expiryDate'),   # ISO date string or None
        'isStaple':           bool(body.get('isStaple', False)),
        'lowStockThreshold':  body.get('lowStockThreshold'),
        'addedAt':            now,
        'updatedAt':          now
    }

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def _get_item_or_404(user_id, item_id):
    table    = inventory_table()
    response = table.get_item(Key={'userId': user_id, 'itemId': item_id})
    item     = response.get('Item')
    if not item:
        raise NotFoundError(f"Inventory item {item_id} not found")
    return item


def _require_gold_user(user_id):
    """Fetch user and raise SubscriptionError if not Gold."""
    from shared import get_user_or_404, is_gold, SubscriptionError
    user = get_user_or_404(user_id)
    if not is_gold(user):
        raise SubscriptionError("Inventory management requires a Meally Gold subscription")
