# Meally — Administrator's Guide

Operational tasks for running and managing Meally. This is the place to look when you need to do something that's not exposed through the app UI — granting comp accounts, inspecting backend data, deploying changes, etc.

This guide will grow over time as new admin tasks come up.

---

## Granting Gold to a user (comp accounts)

Use this for friends, family, beta testers, or anyone who should have full Gold access without paying.

The script lives in `meally-api/grant_comp_gold.py` and writes directly to the `meally-users` DynamoDB table.

### Prerequisites (one-time)

1. **boto3 installed** — `pip install boto3`
2. **AWS credentials configured** — verify with `aws sts get-caller-identity`. If that fails, run `aws configure` and enter your access key, secret, and region (`us-east-1`).
3. **The user must already have signed up in the app.** The script looks them up by email, so the account must exist first.

### Easy path — double-click the `.bat`

Open `meally-api/grant_gold.bat` in File Explorer. It will prompt:

```
Email address: friend@example.com
Duration (permanent / 3 / 6): 3
```

Type the values, hit Enter, and Gold is granted.

### From PowerShell

```powershell
cd C:\Users\jenni\meally-api
python grant_comp_gold.py <email> <duration>
```

Where `<duration>` is either a number of months (e.g. `3`, `6`, `12`) or the word `permanent`.

**Examples:**

```powershell
python grant_comp_gold.py friend@example.com 3
python grant_comp_gold.py friend@example.com 12
python grant_comp_gold.py friend@example.com permanent
```

### Revoking a comp pass

```powershell
python grant_comp_gold.py revoke friend@example.com
```

This sets `compAccount=false` and removes any `compExpiry`. The user immediately drops back to Free tier.

### What the script does under the hood

It updates these fields on the user record in `meally-users`:

| Field | Value when granting | Value when revoking |
|---|---|---|
| `compAccount` | `true` | `false` |
| `compExpiry` | ISO date 30 × months from now (omitted if permanent) | removed |
| `updatedAt` | current timestamp | current timestamp |

The `useIsGold()` selector in the app checks `compAccount` first — if `true` and `compExpiry` is either absent or still in the future, the user is treated as Gold.

### Caveats

- **The user must log out and log back in** (or fully close and re-open the app) for the change to take effect — the auth store caches the user object on load.
- The script prints the `userId` on success. Save it if you need to verify the change in DynamoDB later.
- Granting `permanent` to a user who previously had a time-limited pass correctly removes the old `compExpiry`.
- The script scans the table by email. On a small user base this is fine; if Meally ever has thousands of users, this could be migrated to a GSI on email for faster lookups.

---

## Where things live

Quick reference for which file or service does what:

| Component | Location |
|---|---|
| Frontend (React Native / Expo Router) | `C:\Users\jenni\meally-app` |
| Backend (AWS SAM / Python Lambda) | `C:\Users\jenni\meally-api` |
| API base URL | `https://dtdtr5vwce.execute-api.us-east-1.amazonaws.com/Prod` |
| AWS region | `us-east-1` |
| DynamoDB tables | `meally-users`, `meally-meal-plans`, `meally-recipes`, `meally-shopping-list`, `meally-inventory`, `meally-meal-history`, `meally-household` |
| Cognito user pool | `meally-user-pool` |
| S3 bucket (avatars) | `meally-avatars-{accountId}` |
| Anthropic API key | SSM parameter `/meally/anthropic-api-key` |

---

## Deploying backend changes

When you change anything in `meally-api/` (Python code, `template.yaml`, etc.):

```powershell
cd C:\Users\jenni\meally-api
sam build
sam deploy
```

`sam deploy` uses settings from `samconfig.toml` (already configured), so it won't prompt for stack name or region.

If you only changed Python code (no template changes), `sam deploy` is enough — it'll just update the affected Lambda functions.

If you added a new route, table, or permission in `template.yaml`, the deploy will also update API Gateway / DynamoDB / IAM accordingly.

---

## Publishing a new version to beta testers

For a JS-only change (the typical case):

```powershell
cd C:\Users\jenni\meally-app
eas update --branch main --message "What changed"
```

Testers get the update next time they open Expo Go.

For full setup details, see `docs/BETA_TESTING.md`.

---

## (Future) Other admin tasks

Add new sections below as they come up. Some likely candidates:

- Resetting a user's password
- Inspecting a user's full data (preferences, plan, inventory) for support
- Bulk-deleting test accounts
- Rotating the Anthropic API key
- Backing up DynamoDB tables before risky migrations
