import json
import base64
from datetime import datetime, timezone
from shared import (
    handle_errors, require_user_id, get_user_or_404,
    users_table, is_gold,
    s3, avatars_bucket_name, generate_avatar_presigned_url,
    success, created, no_content, error,
    parse_body, get_path_param,
    ValidationError, NotFoundError
)

# ─── ROUTER ────────────────────────────────────────────────────────────────────

@handle_errors
def lambda_handler(event, context):
    method = event['httpMethod']
    path   = event['resource']

    if path == '/users/me':
        if method == 'GET':    return get_user(event)
        if method == 'PUT':    return update_user(event)
        if method == 'DELETE': return delete_user(event)

    if path == '/users/me/avatar':
        if method == 'POST': return upload_avatar(event)

    return error("Route not found", 404)

# ─── GET /users/me ─────────────────────────────────────────────────────────────

def get_user(event):
    """
    Returns the current user's profile.
    If the user doesn't exist yet (first Cognito login), auto-creates a default profile.
    """
    user_id = require_user_id(event)
    table = users_table()

    response = table.get_item(Key={'userId': user_id})
    user = response.get('Item')

    if not user:
        # Auto-create profile on first login
        user = _create_default_user(user_id, event)
        table.put_item(Item=user)
        return created(_sanitize(user))

    return success(_sanitize(user))

# ─── PUT /users/me ─────────────────────────────────────────────────────────────

def update_user(event):
    """
    Updates the current user's profile.
    Allowed fields: name, preferences, householdSize, timezone.
    Subscription tier and compAccount cannot be set by the user.
    """
    user_id = require_user_id(event)
    body = parse_body(event)

    allowed_fields = {'name', 'householdSize', 'timezone', 'preferences', 'storageLocations', 'tutorialCompletedAt'}
    updates = {k: v for k, v in body.items() if k in allowed_fields}

    if not updates:
        raise ValidationError("No valid fields provided for update")

    # Validate preferences if provided
    if 'preferences' in updates:
        _validate_preferences(updates['preferences'])

    table = users_table()
    user = get_user_or_404(user_id)

    # Merge preferences rather than replace entirely
    if 'preferences' in updates and 'preferences' in user:
        user['preferences'].update(updates.pop('preferences'))
        updates['preferences'] = user['preferences']

    # Build DynamoDB update expression
    expression_parts = []
    expression_values = {}
    expression_names = {}

    for key, value in updates.items():
        placeholder = f":val_{key}"
        name_placeholder = f"#attr_{key}"
        expression_parts.append(f"{name_placeholder} = {placeholder}")
        expression_values[placeholder] = value
        expression_names[name_placeholder] = key

    expression_parts.append("#attr_updatedAt = :val_updatedAt")
    expression_values[":val_updatedAt"] = datetime.now(timezone.utc).isoformat()
    expression_names["#attr_updatedAt"] = "updatedAt"

    table.update_item(
        Key={'userId': user_id},
        UpdateExpression="SET " + ", ".join(expression_parts),
        ExpressionAttributeValues=expression_values,
        ExpressionAttributeNames=expression_names
    )

    updated_user = get_user_or_404(user_id)
    return success(_sanitize(updated_user))

# ─── POST /users/me/avatar ─────────────────────────────────────────────────────

def upload_avatar(event):
    """
    Accepts a base64-encoded image, uploads it to the private S3 avatars bucket,
    stores the S3 key on the user record, and returns the updated user with a
    short-lived presigned URL.

    Body: { "imageBase64": "...", "mediaType": "image/jpeg" }
    """
    user_id = require_user_id(event)
    body    = parse_body(event)

    image_base64 = body.get('imageBase64', '')
    media_type   = body.get('mediaType', 'image/jpeg')

    if not image_base64:
        raise ValidationError("imageBase64 is required")

    ALLOWED_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
    if media_type not in ALLOWED_TYPES:
        raise ValidationError(f"mediaType must be one of: {', '.join(ALLOWED_TYPES)}")

    EXTENSIONS = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}
    ext        = EXTENSIONS[media_type]
    avatar_key = f"avatars/{user_id}.{ext}"

    try:
        image_bytes = base64.b64decode(image_base64)
    except Exception:
        raise ValidationError("imageBase64 is not valid base64")

    MAX_BYTES = 5 * 1024 * 1024  # 5 MB
    if len(image_bytes) > MAX_BYTES:
        raise ValidationError("Image must be smaller than 5 MB")

    s3.put_object(
        Bucket=avatars_bucket_name(),
        Key=avatar_key,
        Body=image_bytes,
        ContentType=media_type,
    )

    # Persist the S3 key (not the URL) so we can always generate fresh presigned URLs
    table = users_table()
    table.update_item(
        Key={'userId': user_id},
        UpdateExpression="SET avatarKey = :key, updatedAt = :now",
        ExpressionAttributeValues={
            ':key': avatar_key,
            ':now': datetime.now(timezone.utc).isoformat(),
        }
    )

    updated_user = get_user_or_404(user_id)
    return success(_sanitize(updated_user))

# ─── DELETE /users/me ──────────────────────────────────────────────────────────

def delete_user(event):
    """
    Deletes the current user's profile.
    Note: does not cascade-delete other tables — that is handled by a
    separate cleanup process to avoid Lambda timeout on large datasets.
    """
    user_id = require_user_id(event)
    table = users_table()

    # Confirm user exists before deleting
    get_user_or_404(user_id)

    table.delete_item(Key={'userId': user_id})
    return no_content()

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def _create_default_user(user_id, event):
    """Build a default user record for a first-time Cognito login."""
    claims = event.get('requestContext', {}).get('authorizer', {}).get('claims', {})
    now = datetime.now(timezone.utc).isoformat()

    return {
        'userId': user_id,
        'email': claims.get('email', ''),
        'name': claims.get('name', ''),
        'subscriptionTier': 'free',
        'subscriptionExpiry': None,
        'compAccount': False,
        'householdSize': 1,
        'timezone': 'America/New_York',
        'preferences': {
            'dietaryRestrictions': [],
            'cuisinePreferences':  [],
            'dislikes':            [],
            'cookingSkillLevel':   'intermediate',
            'avgCookTimeMinutes':  30,
            'mealRepeatPreference': 'some_variety',  # avoid_repeats | some_variety | no_preference
            'mealSlots':           ['dinner'],        # breakfast | lunch | dinner
        },
        'storageLocations': [],
        'createdAt': now,
        'updatedAt': now
    }

def _validate_preferences(prefs):
    """Basic validation for the preferences map."""
    if not isinstance(prefs, dict):
        raise ValidationError("preferences must be an object")

    valid_skill_levels = {'beginner', 'intermediate', 'advanced'}
    if 'cookingSkillLevel' in prefs and prefs['cookingSkillLevel'] not in valid_skill_levels:
        raise ValidationError(f"cookingSkillLevel must be one of: {', '.join(valid_skill_levels)}")

    valid_repeat_prefs = {'avoid_repeats', 'some_variety', 'no_preference'}
    if 'mealRepeatPreference' in prefs and prefs['mealRepeatPreference'] not in valid_repeat_prefs:
        raise ValidationError(f"mealRepeatPreference must be one of: {', '.join(valid_repeat_prefs)}")

    if 'avgCookTimeMinutes' in prefs:
        # Accept int or float (DynamoDB may round-trip as Decimal → float)
        val = prefs['avgCookTimeMinutes']
        if not isinstance(val, (int, float)) or val < 5:
            raise ValidationError("avgCookTimeMinutes must be a number of at least 5")

    valid_slots = {'breakfast', 'lunch', 'dinner'}
    if 'mealSlots' in prefs:
        slots = prefs['mealSlots']
        if not isinstance(slots, list) or not slots:
            raise ValidationError("mealSlots must be a non-empty list")
        invalid = [s for s in slots if s not in valid_slots]
        if invalid:
            raise ValidationError(f"Invalid mealSlots: {invalid}. Must be breakfast, lunch, or dinner")

def _sanitize(user):
    """Remove internal fields before returning to the client.
    Converts the stored avatarKey into a short-lived presigned URL.
    Exposes compExpiry so the app can display 'Gold until <date>'."""
    sanitized = dict(user)
    sanitized.pop('subscriptionExpiry', None)  # Expose tier but not raw paid expiry

    # compExpiry IS exposed — the app uses it to show the pass end date
    # (it's non-sensitive; the user knowing their own pass expiry is fine)

    # Swap the S3 key for a presigned URL the app can use directly
    avatar_key = sanitized.pop('avatarKey', None)
    sanitized['avatarUrl'] = generate_avatar_presigned_url(avatar_key)

    return sanitized
