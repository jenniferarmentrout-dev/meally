# Meally

AI-assisted meal planning for households. Pantry-aware, recipe-rich, and built around the idea that the best meal plan uses what you already have.

## Repository structure

This is a monorepo containing both halves of the product:

| Directory | What lives here |
|---|---|
| **[`meally-app/`](./meally-app)** | React Native / Expo Router mobile app (iOS + Android) |
| **[`meally-api/`](./meally-api)** | AWS SAM backend — Python Lambdas, DynamoDB, Cognito, S3 |

Both are deployed independently — the mobile app via EAS Update / EAS Build, the backend via `sam build && sam deploy`.

## Getting started

### Prerequisites

- **Node.js** 20+
- **Python** 3.14
- **AWS SAM CLI** for backend deploys
- **EAS CLI** (`npm i -g eas-cli`) for app builds and over-the-air updates
- **Expo Go** on your phone for the fastest iteration loop

### Run the mobile app locally

```bash
cd meally-app
npm install
npx expo start
```

Scan the QR code with Expo Go on your phone (must be on the same Wi-Fi as your computer for local dev).

### Deploy the backend

```bash
cd meally-api
sam build
sam deploy
```

Backend is deployed to `us-east-1`. AWS credentials must be configured locally (`aws configure` or `~/.aws/credentials`).

## Documentation

- [`meally-app/docs/FEATURES.md`](./meally-app/docs/FEATURES.md) — full feature inventory and how each works
- [`meally-app/docs/BETA_TESTING.md`](./meally-app/docs/BETA_TESTING.md) — distribution mechanics for sharing builds with testers
- [`meally-app/docs/ADMINISTRATOR_GUIDE.md`](./meally-app/docs/ADMINISTRATOR_GUIDE.md) — operational tasks (granting Gold comp accounts, deploys, future ops)
- [`meally-app/docs/DESIGN_BRIEF.md`](./meally-app/docs/DESIGN_BRIEF.md) — design engagement scope

## Tech stack

**Mobile**
- React Native 0.81 / Expo SDK 54
- Expo Router (file-based navigation)
- Zustand (state management)
- TypeScript strict mode

**Backend**
- AWS SAM (CloudFormation)
- Python 3.14 Lambdas
- DynamoDB (per-user keyed tables)
- Cognito (email + password auth)
- S3 (avatar storage)
- Anthropic Claude API for meal generation, recipe writing, photo/receipt scanning

**Integrations**
- Instacart Connect API for one-tap shopping list export
- Open Food Facts for barcode lookups

## License

Private — all rights reserved.
