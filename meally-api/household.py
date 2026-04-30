import uuid
from datetime import datetime, timezone
from shared import (
    handle_errors, require_user_id, get_user_or_404, is_gold,
    household_table,
    success, created, no_content, error,
    parse_body, get_path_param,
    ValidationError, NotFoundError, SubscriptionError
)

# ─── CONSTANTS ─────────────────────────────────────────────────────────────────

MAX_HOUSEHOLD_MEMBERS = 6

VALID_DIETARY_RESTRICTIONS = {
    'vegetarian', 'vegan', 'gluten-free', 'dairy-free',
    'nut-free', 'shellfish-free', 'egg-free', 'soy-free',
    'halal', 'kosher', 'low-carb', 'diabetic-friendly'
}

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/household':
        if method == 'GET':  return list_members(event)
        if method == 'POST': return add_member(event)

    if path == '/household/{memberId}':
        if method == 'PUT':    return update_member(event)
        if method == 'DELETE': return delete_member(event)

    return error("Route not found", 404)

# ─── GET /household ────────────────────────────────────────────────────────────

def list_members(event):
    """
    Gold only. Returns all household members for the user.
    Sorted by name alphabetically.
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    table    = household_table()
    response = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id}
    )
    items = response.get('Items', [])
    items.sort(key=lambda m: m.get('name', '').lower())

    return success(items)

# ─── POST /household ───────────────────────────────────────────────────────────

def add_member(event):
    """
    Gold only. Adds a household member.
    Maximum 6 members per household.
    Body: {
      "name": "Jake",
      "dietaryRestrictions": ["gluten-free"],
      "allergies": ["peanuts"],
      "avatar": "🧒"             (optional emoji or initials)
    }
    """
    user_id = require_user_id(event)
    _require_gold_user(user_id)

    # Enforce member limit
    table    = household_table()
    existing = table.query(
        KeyConditionExpression='userId = :uid',
        ExpressionAttributeValues={':uid': user_id},
        Select='COUNT'
    )
    if existing.get('Count', 0) >= MAX_HOUSEHOLD_MEMBERS:
        raise ValidationError(f"Household is limited to {MAX_HOUSEHOLD_MEMBERS} members")

    body = parse_body(event)
    name = body.get('name', '').strip()
    if not name:
        raise ValidationError("name is required")

    dietary = body.get('dietaryRestrictions', [])
    _validate_dietary_restrictions(dietary)

    now    = datetime.now(timezone.utc).isoformat()
    member = {
        'userId':               user_id,
        'memberId':             str(uuid.uuid4()),
        'name':                 name,
        'avatar':               body.get('avatar', ''),
        'dietaryRestrictions':  dietary,
        'allergies':            body.get('allergies', []),
        'createdAt':            now,
        'updatedAt':            now
    }

    table.put_item(Item=member)
    return created(member)

# ─── PUT /household/{memberId} ─────────────────────────────────────────────────

def update_member(event):
    """
    Gold only. Updates a household member's profile.
    Allowed fields: name, avatar, dietaryRestrictions, allergies
    """
    user_id   = require_user_id(event)
    member_id = get_path_param(event, 'memberId')
    _require_gold_user(user_id)

    body = parse_body(event)

    allowed = {'name', 'avatar', 'dietaryRestrictions', 'allergies'}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise ValidationError("No valid fields provided for update")

    if 'name' in updates and not updates['name'].strip():
        raise ValidationError("name cannot be empty")

    if 'dietaryRestrictions' in updates:
        _validate_dietary_restrictions(updates['dietaryRestrictions'])

    _get_member_or_404(user_id, member_id)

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

    household_table().update_item(
        Key={'userId': user_id, 'memberId': member_id},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=expression_values,
        ExpressionAttributeNames=expression_names
    )

    updated = _get_member_or_404(user_id, member_id)
    return success(updated)

# ─── DELETE /household/{memberId} ─────────────────────────────────────────────

def delete_member(event):
    """Gold only. Removes a household member."""
    user_id   = require_user_id(event)
    member_id = get_path_param(event, 'memberId')
    _require_gold_user(user_id)

    _get_member_or_404(user_id, member_id)
    household_table().delete_item(Key={'userId': user_id, 'memberId': member_id})
    return no_content()

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def _get_member_or_404(user_id, member_id):
    table    = household_table()
    response = table.get_item(Key={'userId': user_id, 'memberId': member_id})
    member   = response.get('Item')
    if not member:
        raise NotFoundError(f"Household member {member_id} not found")
    return member


def _validate_dietary_restrictions(restrictions):
    if not isinstance(restrictions, list):
        raise ValidationError("dietaryRestrictions must be a list")
    invalid = [r for r in restrictions if r not in VALID_DIETARY_RESTRICTIONS]
    if invalid:
        raise ValidationError(
            f"Invalid dietary restrictions: {', '.join(invalid)}. "
            f"Valid options: {', '.join(sorted(VALID_DIETARY_RESTRICTIONS))}"
        )


def _require_gold_user(user_id):
    user = get_user_or_404(user_id)
    if not is_gold(user):
        raise SubscriptionError("Household profiles require a Meally Gold subscription")
