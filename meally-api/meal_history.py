import uuid
from datetime import datetime, timezone, timedelta
from shared import (
    handle_errors, require_user_id, get_user_or_404,
    meal_history_table,
    success, created, no_content, error,
    parse_body, get_path_param, get_query_param,
    ValidationError, NotFoundError
)

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

TTL_DAYS = 90  # Meal history entries expire after 90 days

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/meal-history':
        if method == 'GET':    return get_history(event)
        if method == 'POST':   return add_entry(event)
        if method == 'DELETE': return clear_history(event)

    if path == '/meal-history/{mealDate}':
        if method == 'DELETE': return delete_entry(event)

    return error("Route not found", 404)

# ─── GET /meal-history ─────────────────────────────────────────────────────────

def get_history(event):
    """
    Returns the user's meal history, newest first.
    Query params:
      ?limit=20  — max entries to return (default 20, max 100)
    """
    user_id = require_user_id(event)

    limit = int(get_query_param(event, 'limit', '20'))
    if limit < 1 or limit > 100:
        raise ValidationError("limit must be between 1 and 100")

    table    = meal_history_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id},
        ScanIndexForward=False,  # newest first
        Limit=limit
    )
    items = response.get('Items', [])

    # Strip internal TTL field before returning
    for item in items:
        item.pop('ttl', None)

    return success(items)

# ─── POST /meal-history ────────────────────────────────────────────────────────

def add_entry(event):
    """
    Manually marks a meal as cooked and adds it to history.
    This is called when a user marks a meal as made in the app.
    Meal plan generation auto-archives via meal_plans.py — this is for manual entries.
    Body: {
      "mealName": "Spaghetti Bolognese",
      "mealDate": "2026-04-24",   (optional, defaults to today)
      "recipeId": "abc-123"       (optional, links to saved recipe)
    }
    """
    user_id = require_user_id(event)
    body    = parse_body(event)

    meal_name = body.get('mealName', '').strip()
    if not meal_name:
        raise ValidationError("mealName is required")

    meal_date = body.get('mealDate', '').strip()
    if meal_date:
        _validate_date_format(meal_date)
    else:
        meal_date = datetime.now(timezone.utc).date().isoformat()

    now        = datetime.now(timezone.utc).isoformat()
    ttl_expiry = int((datetime.now(timezone.utc) + timedelta(days=TTL_DAYS)).timestamp())

    # mealDate is the sort key — append a short UUID suffix to allow
    # multiple meals on the same date without overwriting each other
    sort_key = f"{meal_date}#{str(uuid.uuid4())[:8]}"

    item = {
        'userId':   user_id,
        'mealDate': sort_key,
        'mealName': meal_name,
        'recipeId': body.get('recipeId'),
        'addedAt':  now,
        'ttl':      ttl_expiry
    }

    meal_history_table().put_item(Item=item)

    # Strip TTL before returning
    response_item = dict(item)
    response_item.pop('ttl', None)

    return created(response_item)

# ─── DELETE /meal-history/{mealDate} ──────────────────────────────────────────

def delete_entry(event):
    """Deletes a single meal history entry by its mealDate sort key."""
    user_id   = require_user_id(event)
    meal_date = get_path_param(event, 'mealDate')

    _get_entry_or_404(user_id, meal_date)
    meal_history_table().delete_item(Key={'userId': user_id, 'mealDate': meal_date})
    return no_content()

# ─── DELETE /meal-history ──────────────────────────────────────────────────────

def clear_history(event):
    """
    Clears all meal history entries for the user.
    Note: DynamoDB TTL will also auto-expire entries after 90 days,
    but this allows the user to manually wipe their history immediately.
    """
    user_id = require_user_id(event)

    table    = meal_history_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])

    deleted_count = 0
    for item in items:
        table.delete_item(Key={'userId': user_id, 'mealDate': item['mealDate']})
        deleted_count += 1

    return success({'deleted': deleted_count})

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def _get_entry_or_404(user_id, meal_date):
    table    = meal_history_table()
    response = table.get_item(Key={'userId': user_id, 'mealDate': meal_date})
    item     = response.get('Item')
    if not item:
        raise NotFoundError(f"Meal history entry '{meal_date}' not found")
    return item


def _validate_date_format(date_str):
    """Validates that a string is a valid ISO date (YYYY-MM-DD)."""
    try:
        datetime.strptime(date_str, '%Y-%m-%d')
    except ValueError:
        raise ValidationError("mealDate must be a valid date in YYYY-MM-DD format")
