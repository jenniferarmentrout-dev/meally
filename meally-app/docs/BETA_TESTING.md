# Beta Testing Meally via Expo Go

This guide explains how to share Meally with beta testers who are **not on your local Wi-Fi network**, using Expo Go.

The mechanism is **EAS Update** — you publish your JavaScript bundle to Expo's servers, and testers open it in Expo Go via a link or QR code. Updates are over-the-air: every time you `eas update`, testers get the latest version next time they open the app.

---

## Part 1 — One-time setup (you, the developer)

You only do these steps once. After that, sending updates is a single command.

### Prerequisites

- An Expo account at [expo.dev](https://expo.dev) (free)
- Node.js installed (you already have this)

### Step 1 — Install the EAS CLI

In any terminal:

```bash
npm install -g eas-cli
```

Verify it installed:

```bash
eas --version
```

### Step 2 — Log in to your Expo account

```bash
eas login
```

It will prompt for your Expo username/email and password.

### Step 3 — Add your Expo account to `app.json`

Open `meally-app/app.json` and add an `owner` field with your Expo username:

```json
"expo": {
  "name": "Meally",
  "slug": "meally-app",
  "owner": "YOUR_EXPO_USERNAME",
  ...
}
```

Replace `YOUR_EXPO_USERNAME` with the username you log into expo.dev with.

### Step 4 — Configure EAS Update

From the project root:

```bash
cd C:\Users\jenni\meally-app
eas update:configure
```

This automatically:

- Adds a `projectId` to your `app.json` under `extra.eas`
- Sets up the `runtimeVersion` and update channel config
- Creates an `eas.json` file if you don't have one

You'll end up with something like this added to `app.json`:

```json
"extra": {
  "eas": {
    "projectId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
  }
},
"runtimeVersion": {
  "policy": "appVersion"
},
"updates": {
  "url": "https://u.expo.dev/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
}
```

> Don't manually edit any of these — the CLI manages them.

### Step 5 — Publish your first update

```bash
eas update --branch main --message "First beta release"
```

This packages up your current code, uploads it, and prints:

- The **update URL** (something like `https://expo.dev/preview/update?...`)
- A **QR code** in the terminal
- A confirmation when the upload finishes

Copy the URL — that's what testers will use.

---

## Part 2 — Sending updates after a code change

Every time you want testers to see new changes, just run:

```bash
eas update --branch main --message "What changed in this update"
```

The message is whatever you want — "Fixed barcode scan", "Added meal history screen", etc. Testers don't see it directly but it's helpful for your own log on expo.dev.

Testers get the update automatically the next time they open the app in Expo Go — no action needed on their end.

---

## Part 3 — Instructions for your beta testers

Send this section to each tester (you can copy/paste it as-is into a text or email):

---

### How to install Meally

#### iPhone

1. Install **Expo Go** from the App Store: [https://apps.apple.com/app/expo-go/id982107779](https://apps.apple.com/app/expo-go/id982107779)
2. Open this link on your iPhone:

   `[YOUR UPDATE URL HERE]`

3. iOS will ask which app to open it with — choose **Expo Go**.
4. The app will load. The first launch takes 30–60 seconds; after that it's instant.

#### Android

1. Install **Expo Go** from the Play Store: [https://play.google.com/store/apps/details?id=host.exp.exponent](https://play.google.com/store/apps/details?id=host.exp.exponent)
2. Open Expo Go.
3. Tap **"Scan QR code"** at the top, and scan this:

   `[YOUR QR CODE OR LINK HERE]`

   Or paste this URL directly into Expo Go's "Enter URL manually" field:

   `[YOUR UPDATE URL HERE]`

4. The app will load. The first launch takes 30–60 seconds; after that it's instant.

#### What testers should know

- **You do not need to be on the same Wi-Fi as Jenni** — the app loads from Expo's servers.
- **Updates are automatic.** When new versions are published, you'll get them the next time you open the app in Expo Go. No reinstall needed.
- **Notifications:** the first time you create a meal plan or add a kitchen item with an expiry date, the app will ask for notification permission. Say yes if you want meal reminders and expiry warnings.
- **Camera:** scanning barcodes, snapping a fridge photo, or scanning receipts will ask for camera permission.
- **Account:** you'll need to sign up with email + password and verify via a 6-digit code sent to your inbox.
- **Bug reports:** [add your preferred contact method here — email, Slack, Discord, etc.]

---

## Troubleshooting

### "Project not found" or "Update not available"

The tester is using an outdated link, or the update was deleted. Run `eas update --branch main --message "Re-publish"` and send them the new URL.

### Tester sees an old version

They have the app cached. In Expo Go, they can pull down on the project list to refresh, or fully close and reopen Expo Go.

### Native module errors on tester's device

If you add a new native dependency (anything beyond what's in Expo SDK 54), Expo Go will crash because the new module isn't bundled into Expo Go itself. In that case, you'd need to switch from Expo Go to **EAS Build with internal distribution** — that creates a real installable APK / TestFlight build. Document for that path is separate; ping Claude if you need it.

### "Bundling..." takes forever on the tester's first open

That's normal for the first launch — the JS bundle is several MB. Subsequent opens are instant.

---

## Useful commands

| Command | What it does |
|---|---|
| `eas whoami` | Shows which Expo account you're logged into |
| `eas update --branch main` | Publishes a new update to the `main` branch |
| `eas update:list --branch main` | Lists all updates published to `main` |
| `eas update:view {update-id}` | Inspects a specific update |
| `eas update:rollback --branch main` | Reverts to the previous update if something broke |

---

## Where things live on expo.dev

After your first update, you'll have a project page at:

`https://expo.dev/accounts/YOUR_USERNAME/projects/meally-app`

From there you can:

- See all updates ever published
- Manage branches (e.g. `main` for production beta, `experimental` for your own testing)
- Invite collaborators
- View basic analytics on update downloads
