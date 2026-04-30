"""
grant_comp_gold.py — Grant a time-limited (or permanent) Meally Gold comp pass.

Usage:
    python grant_comp_gold.py <email> <months>
    python grant_comp_gold.py <email> permanent

Examples:
    python grant_comp_gold.py friend@example.com 3
    python grant_comp_gold.py friend@example.com 6
    python grant_comp_gold.py friend@example.com permanent

Requires:
    - boto3 installed locally  (pip install boto3)
    - AWS credentials configured (~/.aws/credentials or env vars)
    - The meally-users DynamoDB table accessible in us-east-1
"""

import sys
import boto3
from datetime import datetime, timezone, timedelta

# ─── CONFIG ────────────────────────────────────────────────────────────────────

TABLE_NAME = 'meally-users'
REGION     = 'us-east-1'

# ─── HELPERS ───────────────────────────────────────────────────────────────────

def find_user_by_email(table, email: str) -> dict | None:
    """Scan the users table for the given email (case-insensitive)."""
    response = table.scan(
        FilterExpression='email = :e',
        ExpressionAttributeValues={':e': email.lower().strip()}
    )
    items = response.get('Items', [])
    if not items:
        # Try with original casing in case it was stored differently
        response = table.scan(
            FilterExpression='email = :e',
            ExpressionAttributeValues={':e': email.strip()}
        )
        items = response.get('Items', [])
    return items[0] if items else None


def grant_gold(email: str, months: int | None):
    """
    Set compAccount=True on the user with the given email.
    If months is None, the pass is permanent (no compExpiry set).
    """
    dynamodb = boto3.resource('dynamodb', region_name=REGION)
    table    = dynamodb.Table(TABLE_NAME)

    print(f"\n🔍  Looking up {email}...")
    user = find_user_by_email(table, email)

    if not user:
        print(f"❌  No user found with email: {email}")
        print("    Make sure they've created an account in the app first.")
        sys.exit(1)

    user_id   = user['userId']
    user_name = user.get('name') or email
    now       = datetime.now(timezone.utc)

    if months is None:
        comp_expiry = None
        expiry_label = 'permanent'
    else:
        comp_expiry  = (now + timedelta(days=months * 30)).isoformat()
        expiry_label = f"until {(now + timedelta(days=months * 30)).strftime('%B %d, %Y')}"

    # Build update expression
    update_expr  = "SET compAccount = :ca, updatedAt = :now"
    expr_values  = {
        ':ca':  True,
        ':now': now.isoformat(),
    }

    if comp_expiry:
        update_expr += ", compExpiry = :ce"
        expr_values[':ce'] = comp_expiry
    else:
        # Remove compExpiry if it was previously set (permanent grant)
        update_expr += " REMOVE compExpiry"

    table.update_item(
        Key={'userId': user_id},
        UpdateExpression=update_expr,
        ExpressionAttributeValues=expr_values,
    )

    print(f"✅  Gold granted to {user_name} ({email})")
    print(f"    Pass: {expiry_label}")
    print(f"    userId: {user_id}")


def revoke_gold(email: str):
    """Remove comp gold from a user."""
    dynamodb = boto3.resource('dynamodb', region_name=REGION)
    table    = dynamodb.Table(TABLE_NAME)

    print(f"\n🔍  Looking up {email}...")
    user = find_user_by_email(table, email)

    if not user:
        print(f"❌  No user found with email: {email}")
        sys.exit(1)

    user_id   = user['userId']
    user_name = user.get('name') or email

    table.update_item(
        Key={'userId': user_id},
        UpdateExpression="SET compAccount = :ca, updatedAt = :now REMOVE compExpiry",
        ExpressionAttributeValues={
            ':ca':  False,
            ':now': datetime.now(timezone.utc).isoformat(),
        }
    )

    print(f"✅  Gold revoked from {user_name} ({email})")


# ─── MAIN ──────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)

    cmd   = sys.argv[1].lower().strip()
    email = sys.argv[1].strip()

    # Allow: grant_comp_gold.py revoke friend@example.com
    if cmd == 'revoke':
        if len(sys.argv) < 3:
            print("Usage: python grant_comp_gold.py revoke <email>")
            sys.exit(1)
        revoke_gold(sys.argv[2].strip())
        sys.exit(0)

    # Normal usage: grant_comp_gold.py <email> <months|permanent>
    duration = sys.argv[2].strip().lower()

    if duration == 'permanent':
        months = None
    else:
        try:
            months = int(duration)
            if months < 1:
                raise ValueError
        except ValueError:
            print(f"❌  Duration must be a number of months or 'permanent'. Got: {duration}")
            sys.exit(1)

    grant_gold(email, months)
