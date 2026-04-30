import json
import os
import decimal
import boto3
from botocore.exceptions import ClientError

# ─── JSON ENCODER ──────────────────────────────────────────────────────────────

class _DynamoEncoder(json.JSONEncoder):
    """Converts DynamoDB Decimal values to int (whole numbers) or float."""
    def default(self, obj):
        if isinstance(obj, decimal.Decimal):
            return int(obj) if obj % 1 == 0 else float(obj)
        return super().default(obj)

# ─── AWS CLIENTS ───────────────────────────────────────────────────────────────

dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
ssm      = boto3.client('ssm',      region_name='us-east-1')
s3       = boto3.client('s3',       region_name='us-east-1')

# ─── TABLE REFERENCES ──────────────────────────────────────────────────────────

def get_table(env_var):
    table_name = os.environ.get(env_var)
    if not table_name:
        raise ValueError(f"Environment variable {env_var} is not set")
    return dynamodb.Table(table_name)

def users_table():       return get_table('USERS_TABLE')
def meal_plans_table():  return get_table('MEAL_PLANS_TABLE')
def recipes_table():     return get_table('RECIPES_TABLE')
def shopping_list_table(): return get_table('SHOPPING_LIST_TABLE')
def inventory_table():   return get_table('INVENTORY_TABLE')
def meal_history_table(): return get_table('MEAL_HISTORY_TABLE')
def household_table():   return get_table('HOUSEHOLD_TABLE')

# ─── SSM PARAMETER STORE ───────────────────────────────────────────────────────

_ssm_cache = {}

def get_ssm_parameter(name, decrypt=True):
    """Fetch a parameter from SSM Parameter Store with in-memory caching."""
    if name in _ssm_cache:
        return _ssm_cache[name]
    response = ssm.get_parameter(Name=name, WithDecryption=decrypt)
    value = response['Parameter']['Value']
    _ssm_cache[name] = value
    return value

def get_anthropic_api_key():
    param_name = os.environ.get('ANTHROPIC_API_KEY_PARAM', '/meally/anthropic-api-key')
    return get_ssm_parameter(param_name)


def get_instacart_api_key():
    """
    Returns the Instacart Connect API key from SSM, or None if not yet
    configured. While the partner application is pending, this returns None
    and callers should fall back to a mock URL.
    """
    param_name = os.environ.get('INSTACART_API_KEY_PARAM', '/meally/instacart-api-key')
    try:
        return get_ssm_parameter(param_name)
    except Exception:
        # Param doesn't exist yet (pre-approval) — caller will mock the response
        return None

# ─── INSTACART ─────────────────────────────────────────────────────────────────

# Instacart Connect API base URLs.
# Sandbox: https://connect.dev.instacart.tools
# Prod:    https://connect.instacart.com
# We default to prod; flip via env var INSTACART_API_BASE if needed.
INSTACART_API_BASE   = os.environ.get('INSTACART_API_BASE', 'https://connect.instacart.com')
INSTACART_TIMEOUT_S  = 10


def create_instacart_shopping_list_url(title: str, line_items: list, partner_url: str | None = None):
    """
    Calls Instacart's Products Link API to mint a shoppable URL for a flat
    ingredient list. Returns the URL string.

    line_items: [{ name, quantity?, unit?, display_text? }, ...]
        - name is required
        - quantity/unit are optional
        - display_text (optional) overrides what's shown on the Instacart page

    Falls back to a mock data: URL while the API key is still pending so the
    full UX flow can be tested end-to-end before approval.
    """
    api_key = get_instacart_api_key()
    if not api_key:
        # Mock — opens an Instacart search page with the first item as a
        # placeholder so testers see *something* without us pretending the
        # full integration works.
        first = (line_items[0].get('name') if line_items else 'groceries')
        return f"https://www.instacart.com/store/s?q={urllib_quote(first)}#meally-mock"

    body = {
        "title": title or "Meally Shopping List",
        "image_url": "https://meally.app/assets/icon.png",
        "link_type": "shopping_list",
        "line_items": [_normalise_instacart_line_item(it) for it in line_items],
        "landing_page_configuration": {
            "partner_linkback_url": partner_url or "https://meally.app",
            "enable_pantry_items":  True,
        },
    }

    import urllib.request
    req = urllib.request.Request(
        f"{INSTACART_API_BASE}/idp/v1/products/products_link",
        data=json.dumps(body).encode('utf-8'),
        headers={
            "Content-Type":  "application/json",
            "Accept":        "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=INSTACART_TIMEOUT_S) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    url = data.get('products_link_url')
    if not url:
        raise RuntimeError(f"Instacart did not return a products_link_url: {data}")
    return url


def create_instacart_recipe_url(recipe_name: str, ingredients: list, image_url: str | None = None,
                                 servings: int | None = None, partner_url: str | None = None):
    """
    Calls Instacart's Recipe Page API for a single recipe. Returns the URL.

    ingredients: [{ name, quantity?, unit? }, ...]
    """
    api_key = get_instacart_api_key()
    if not api_key:
        first = (ingredients[0].get('name') if ingredients else 'groceries')
        return f"https://www.instacart.com/store/s?q={urllib_quote(first)}#meally-mock-recipe"

    body = {
        "title":          recipe_name or "Meally Recipe",
        "image_url":      image_url or "https://meally.app/assets/icon.png",
        "link_type":      "recipe",
        "instructions":   [],   # we don't expose step-by-step on Instacart
        "ingredients":    [_normalise_instacart_line_item(it) for it in ingredients],
        "landing_page_configuration": {
            "partner_linkback_url": partner_url or "https://meally.app",
            "enable_pantry_items":  True,
        },
    }
    if servings:
        body["servings"] = int(servings)

    import urllib.request
    req = urllib.request.Request(
        f"{INSTACART_API_BASE}/idp/v1/products/recipe",
        data=json.dumps(body).encode('utf-8'),
        headers={
            "Content-Type":  "application/json",
            "Accept":        "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=INSTACART_TIMEOUT_S) as resp:
        data = json.loads(resp.read().decode('utf-8'))
    url = data.get('products_link_url')
    if not url:
        raise RuntimeError(f"Instacart did not return a products_link_url: {data}")
    return url


def _normalise_instacart_line_item(item: dict) -> dict:
    """Coerce one of our ingredient dicts into Instacart's shape."""
    out = {"name": (item.get('name') or '').strip()}
    qty = item.get('quantity', item.get('amount'))
    if qty is not None:
        try:
            out["quantity"] = float(qty)
        except (TypeError, ValueError):
            pass
    unit = item.get('unit')
    if unit:
        out["unit"] = str(unit)
    if item.get('display_text'):
        out["display_text"] = item['display_text']
    return out


def urllib_quote(s: str) -> str:
    import urllib.parse
    return urllib.parse.quote(s or '', safe='')

# ─── S3 / AVATARS ──────────────────────────────────────────────────────────────

def avatars_bucket_name():
    name = os.environ.get('AVATARS_BUCKET')
    if not name:
        raise ValueError("AVATARS_BUCKET environment variable is not set")
    return name

AVATAR_URL_EXPIRY = 3600  # 1 hour

def generate_avatar_presigned_url(avatar_key: str) -> str | None:
    """Generate a short-lived presigned GET URL for a private avatar."""
    if not avatar_key:
        return None
    try:
        return s3.generate_presigned_url(
            'get_object',
            Params={'Bucket': avatars_bucket_name(), 'Key': avatar_key},
            ExpiresIn=AVATAR_URL_EXPIRY,
        )
    except Exception:
        return None

# ─── AUTH ──────────────────────────────────────────────────────────────────────

def get_user_id(event):
    """Extract the userId (Cognito sub) from the authorizer claims."""
    try:
        claims = event['requestContext']['authorizer']['claims']
        return claims['sub']
    except (KeyError, TypeError):
        return None

def require_user_id(event):
    """Get userId or raise an exception if not authenticated."""
    user_id = get_user_id(event)
    if not user_id:
        raise AuthError("Unauthorized")
    return user_id

# ─── SUBSCRIPTION / ACCESS ─────────────────────────────────────────────────────

def is_gold(user: dict) -> bool:
    """
    Returns True if the user has Gold access.
    Gold access is granted if:
      - subscriptionTier is 'gold' and subscriptionExpiry has not passed, OR
      - compAccount is True and compExpiry has not passed
        (compExpiry absent = permanent comp)
    """
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat()

    if user.get('compAccount'):
        comp_expiry = user.get('compExpiry')
        if not comp_expiry:
            return True   # permanent comp — no expiry set
        return now <= comp_expiry

    if user.get('subscriptionTier') == 'gold':
        expiry = user.get('subscriptionExpiry')
        if not expiry:
            return True   # no expiry set — treat as active
        return now <= expiry

    return False

def require_gold(user: dict):
    """Raise an exception if the user does not have Gold access."""
    if not is_gold(user):
        raise SubscriptionError("This feature requires a Meally Gold subscription")

def get_user_or_404(user_id: str) -> dict:
    """Fetch a user from DynamoDB or raise a NotFoundError."""
    table = users_table()
    response = table.get_item(Key={'userId': user_id})
    user = response.get('Item')
    if not user:
        raise NotFoundError(f"User {user_id} not found")
    return user

# ─── RESPONSE BUILDERS ─────────────────────────────────────────────────────────

def success(body, status_code=200):
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps(body, cls=_DynamoEncoder)
    }

def created(body):
    return success(body, status_code=201)

def no_content():
    return {
        'statusCode': 204,
        'headers': {'Access-Control-Allow-Origin': '*'},
        'body': ''
    }

def error(message, status_code=500):
    return {
        'statusCode': status_code,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        },
        'body': json.dumps({'error': message})
    }

# ─── CUSTOM EXCEPTIONS ─────────────────────────────────────────────────────────

class AuthError(Exception):
    pass

class SubscriptionError(Exception):
    pass

class NotFoundError(Exception):
    pass

class ValidationError(Exception):
    pass

# ─── DYNAMO HELPERS ────────────────────────────────────────────────────────────

def clean_item(item: dict) -> dict:
    """
    Prepare an item for DynamoDB write.
    - Strips None and empty-string values at the TOP level (DynamoDB rejects
      empty strings; absent attributes are equivalent).
    - Recursively converts any Python float to Decimal anywhere in the
      document, including inside nested dicts/lists. DynamoDB rejects floats
      everywhere — this catches them regardless of where they originated.
    """
    cleaned = {k: v for k, v in item.items() if v is not None and v != ''}
    return _to_decimal_recursive(cleaned)


def _to_decimal_recursive(obj):
    """Recursively convert floats → Decimal. bool is checked before int
    because bool subclasses int in Python."""
    if isinstance(obj, bool):
        return obj
    if isinstance(obj, float):
        return decimal.Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: _to_decimal_recursive(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_to_decimal_recursive(v) for v in obj]
    return obj

# ─── REQUEST HELPERS ───────────────────────────────────────────────────────────

def parse_body(event):
    """Parse the JSON request body, returning an empty dict if missing."""
    body = event.get('body')
    if not body:
        return {}
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        raise ValidationError("Invalid JSON in request body")

def get_path_param(event, name):
    """Get a path parameter from the event."""
    return (event.get('pathParameters') or {}).get(name)

def get_query_param(event, name, default=None):
    """Get a query string parameter from the event."""
    return (event.get('queryStringParameters') or {}).get(name, default)

# ─── ERROR HANDLER DECORATOR ───────────────────────────────────────────────────

def handle_errors(fn):
    """
    Decorator that wraps a Lambda handler and maps exceptions to HTTP responses.
    Usage:
        @handle_errors
        def lambda_handler(event, context): ...
    """
    import traceback
    def wrapper(event, context):
        try:
            return fn(event, context)
        except AuthError as e:
            return error(str(e), 401)
        except SubscriptionError as e:
            return error(str(e), 403)
        except NotFoundError as e:
            return error(str(e), 404)
        except ValidationError as e:
            return error(str(e), 400)
        except ClientError as e:
            print(f"DynamoDB error: {e}")
            traceback.print_exc()
            return error("Database error", 500)
        except Exception as e:
            print(f"Unexpected error: {e}")
            traceback.print_exc()
            return error("Internal server error", 500)
    return wrapper
