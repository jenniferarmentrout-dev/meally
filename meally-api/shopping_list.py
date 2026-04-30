import uuid
from datetime import datetime, timezone
from shared import (
    handle_errors, require_user_id, get_user_or_404, is_gold,
    shopping_list_table,
    success, created, no_content, error,
    parse_body, get_path_param, get_query_param,
    create_instacart_shopping_list_url,
    ValidationError, NotFoundError, SubscriptionError
)

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

VALID_CATEGORIES = {
    'produce', 'meat', 'seafood', 'dairy', 'bakery',
    'frozen', 'pantry', 'beverages', 'snacks', 'other'
}

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/shopping-list':
        if method == 'GET':    return get_shopping_list(event)
        if method == 'POST':   return add_item(event)
        if method == 'DELETE': return clear_list(event)

    if path == '/shopping-list/{itemId}':
        if method == 'PUT':    return update_item(event)
        if method == 'DELETE': return delete_item(event)

    if path == '/shopping-list/instacart':
        if method == 'POST': return instacart_link(event)

    return error("Route not found", 404)

# ─── GET /shopping-list ────────────────────────────────────────────────────────

def get_shopping_list(event):
    """
    Returns the user's shopping list.
    Free tier: read-only view, items sorted by category.
    Gold tier: same view, full edit capabilities via other endpoints.
    Items are sorted: unchecked first, then by category, then alphabetically.
    """
    user_id = require_user_id(event)

    table    = shopping_list_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])

    # Sort: unchecked first, then by category, then by name
    category_order = {
        'produce': 0, 'meat': 1, 'seafood': 2, 'dairy': 3,
        'bakery': 4, 'frozen': 5, 'pantry': 6,
        'beverages': 7, 'snacks': 8, 'other': 9
    }
    items.sort(key=lambda i: (
        1 if i.get('checked') else 0,
        category_order.get(i.get('category', 'other'), 9),
        i.get('name', '').lower()
    ))

    return success(items)

# ─── POST /shopping-list ───────────────────────────────────────────────────────

def add_item(event):
    """
    Gold only. Manually adds an item to the shopping list.
    Body: { "name": "Oat milk", "category": "dairy" }
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Manually adding items requires a Meally Gold subscription")

    body = parse_body(event)
    name = body.get('name', '').strip()
    if not name:
        raise ValidationError("name is required")

    category = body.get('category', 'other').lower()
    if category not in VALID_CATEGORIES:
        raise ValidationError(f"category must be one of: {', '.join(sorted(VALID_CATEGORIES))}")

    now  = datetime.now(timezone.utc).isoformat()
    item = {
        'userId':   user_id,
        'itemId':   str(uuid.uuid4()),
        'name':     name,
        'category': category,
        'checked':  False,
        'addedBy':  'manual',
        'addedAt':  now,
        'updatedAt': now
    }

    shopping_list_table().put_item(Item=item)
    return created(item)

# ─── PUT /shopping-list/{itemId} ───────────────────────────────────────────────

def update_item(event):
    """
    Gold only. Updates a shopping list item.
    Allowed fields: checked, name, category
    Primary use case: checking/unchecking items while shopping.
    """
    user_id = require_user_id(event)
    item_id = get_path_param(event, 'itemId')
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Updating shopping list items requires a Meally Gold subscription")

    body = parse_body(event)

    allowed = {'checked', 'name', 'category'}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise ValidationError("No valid fields provided for update")

    # Validate category if provided
    if 'category' in updates:
        if updates['category'] not in VALID_CATEGORIES:
            raise ValidationError(f"category must be one of: {', '.join(sorted(VALID_CATEGORIES))}")

    # Confirm item exists and belongs to this user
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

    shopping_list_table().update_item(
        Key={'userId': user_id, 'itemId': item_id},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=expression_values,
        ExpressionAttributeNames=expression_names
    )

    updated = _get_item_or_404(user_id, item_id)
    return success(updated)

# ─── DELETE /shopping-list/{itemId} ───────────────────────────────────────────

def delete_item(event):
    """Gold only. Removes a single item from the shopping list."""
    user_id = require_user_id(event)
    item_id = get_path_param(event, 'itemId')
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Removing shopping list items requires a Meally Gold subscription")

    _get_item_or_404(user_id, item_id)  # confirm exists
    shopping_list_table().delete_item(Key={'userId': user_id, 'itemId': item_id})
    return no_content()

# ─── DELETE /shopping-list ─────────────────────────────────────────────────────

def clear_list(event):
    """
    Gold only. Clears shopping list items.
    Query params:
      ?scope=checked  — removes only checked items (default after a shopping trip)
      ?scope=all      — removes everything including manually added items
      ?scope=plan     — removes only plan-generated items
    Default scope: checked
    """
    user_id = require_user_id(event)
    user    = get_user_or_404(user_id)

    if not is_gold(user):
        raise SubscriptionError("Clearing the shopping list requires a Meally Gold subscription")

    scope = get_query_param(event, 'scope', 'checked').lower()
    valid_scopes = {'checked', 'all', 'plan'}
    if scope not in valid_scopes:
        raise ValidationError(f"scope must be one of: {', '.join(sorted(valid_scopes))}")

    table    = shopping_list_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])

    if scope == 'all':
        to_delete = items
    elif scope == 'checked':
        to_delete = [i for i in items if i.get('checked')]
    elif scope == 'plan':
        to_delete = [i for i in items if i.get('addedBy') == 'plan']

    deleted_count = 0
    for item in to_delete:
        table.delete_item(Key={'userId': user_id, 'itemId': item['itemId']})
        deleted_count += 1

    return success({'deleted': deleted_count, 'scope': scope})

# ─── POST /shopping-list/instacart ─────────────────────────────────────────────

def instacart_link(event):
    """
    Free for all users. Returns an Instacart URL pre-loaded with the unchecked
    items on the user's current shopping list. Optional body: { "scope": "all" }
    to include checked items too (default: only unchecked).
    """
    user_id = require_user_id(event)
    body    = parse_body(event)
    scope   = body.get('scope', 'unchecked')

    table    = shopping_list_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])

    if scope == 'unchecked':
        items = [i for i in items if not i.get('checked')]

    if not items:
        raise ValidationError("Shopping list is empty")

    line_items = [{'name': it.get('name', '')} for it in items if it.get('name')]
    if not line_items:
        raise ValidationError("No valid items to send")

    url = create_instacart_shopping_list_url(
        title="Meally Shopping List",
        line_items=line_items,
    )
    return success({'url': url, 'count': len(line_items)})

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def _get_item_or_404(user_id, item_id):
    table    = shopping_list_table()
    response = table.get_item(Key={'userId': user_id, 'itemId': item_id})
    item     = response.get('Item')
    if not item:
        raise NotFoundError(f"Shopping list item {item_id} not found")
    return item
