# Sharing Meally for Testing

Two options depending on how quickly you need someone in the app.

---

## Option A — Expo Tunnel (fastest, works immediately)

Good for: getting one person testing today, no setup required.

**You (on your machine):**
```bash
npx expo start --tunnel
```
Share the QR code or the `exp://` URL that appears in the terminal.

**Tester (on their phone):**
1. Install **Expo Go** from the App Store or Google Play (free)
2. Scan the QR code you sent, or paste the `exp://` link into Expo Go
3. App loads directly — no install needed

**Limitations:**
- Tester needs Expo Go installed
- Shows dev-mode UI (yellow warning banners, shake menu, etc.)
- Only works while your machine is running `expo start --tunnel`
- Not suitable for non-technical users or polished demos

---

## Option B — EAS Update (OTA updates, proper app experience)

Good for: ongoing testing, polished experience, updates pushed without the tester doing anything.

### One-time setup (you do this once)

```bash
# 1. Install EAS CLI globally
npm install -g eas-cli

# 2. Log in to your Expo account (create one at expo.dev if needed)
eas login

# 3. Link this project to your Expo account
#    This adds a projectId to app.json automatically
eas init

# 4. Create the first build — pick your platform
eas build --profile preview --platform ios     # iPhone
eas build --profile preview --platform android # Android
# Builds run on Expo's servers and take ~15–30 minutes.
# You'll get a link to download/install the .ipa or .apk when done.
```

Send the tester the install link. Once they've installed that build, they never need to reinstall — future updates arrive automatically.

### Pushing updates (ongoing)

Every time you want the tester to see your latest changes:
```bash
eas update --branch preview --message "brief description of what changed"
```
The tester just reopens the app and the new JS bundle loads.

**Limitations:**
- Requires an Expo account (free tier is fine)
- First build takes 15–30 min
- OTA updates only ship JS/asset changes — if you add a native module or change app.json plugins, you need a new full build

---

## Which to use

| | Expo Tunnel | EAS Update |
|---|---|---|
| Setup time | 0 min | ~45 min first time |
| Tester needs | Expo Go app | Nothing after install |
| App looks like | Dev build | Real app |
| Works while you're offline | ❌ | ✅ |
| Good for ongoing testing | ❌ | ✅ |
