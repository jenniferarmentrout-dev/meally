# Meally — Feature Manifest

A complete reference of what's built, what each feature does, and how it works under the hood.

---

## Tiers

| Tier | Cost | What you get |
|---|---|---|
| **Free** | $0 | 3-day meal plan, 1 meal slot/day, basic shopping list, default theme only |
| **Gold** | $8.99/mo or $69.99/yr | 7-day plan, all 3 meal slots (breakfast/lunch/dinner), AI recipe generation, recipe import from URLs, full kitchen/pantry tracking, barcode scanning, photo & receipt scanning, shopping list editing, move-to-kitchen, all colour themes |
| **Comp** | Free (granted) | Treated as Gold; can be permanent or have an expiry date |

*Note: payment integration (RevenueCat / StoreKit) is not yet wired — Upgrade buttons currently show a placeholder alert.*

---

## Authentication

### Sign Up
Email + password + display name. Password requires 8+ chars, uppercase, lowercase, and a number. Backed by AWS Cognito.

### Email Verification
A 6-digit code is emailed after sign-up. Until verified, login fails.

### Login
Standard email/password. Returns an ID token used for all API calls. Token is cached in AsyncStorage.

### Forgot Password
Sends a reset code via email, then accepts the code + new password.

### Logout
Clears the Cognito session and local user state.

---

## Onboarding (8 steps)

Runs once after first verified login. Reachable later via Settings → "Food Preferences" / "Dietary Restrictions" / "Household Members" to edit.

1. **Welcome** — overview of features
2. **Household size** — 1 to 8 people; used to scale recipes and shopping quantities
3. **Dietary restrictions** — multi-select (vegetarian, vegan, gluten-free, dairy-free, nut-free, shellfish-free, egg-free, halal, kosher, low-carb, diabetic-friendly)
4. **Cuisine preferences** — pick favourites from 25 cuisines; meal plans lean toward these
5. **Foods to avoid** — free-text tags (e.g. "mushrooms", "cilantro"); Claude excludes these from generated meals
6. **Cooking skill level + cook time** — beginner/intermediate/advanced + max weeknight cook time (20/30/45/60/90 min)
7. **Meal repeat preference** — lots of variety / some variety / no preference
8. **Meal slots** — which meals to plan (Free: pick 1; Gold: pick any combination of breakfast, lunch, dinner)

---

## Home Screen

The launchpad. Shows:

- **Greeting** — time-of-day aware ("Good morning/afternoon/evening, {firstName}")
- **Avatar button** — opens Settings as a modal
- **Today's Meals card** — every planned meal slot for today with emoji, label, name, and a "Recipe →" button (jumps to Recipes with the meal pre-filled for AI generation)
- **Empty-state generate button** — if no plan exists, shows "Generate 3-Day Plan" (Free) or "Generate 7-Day Plan" (Gold)
- **Quick stats row**:
  - 🛒 items to buy (taps → Shopping)
  - ⚠️ expiring soon (Gold only; turns red if > 0)
  - ⭐/🆓 your plan (taps → upgrade prompt or "you have Gold" alert)
- **Quick Actions grid** — Plan Meals, Shopping List, My Kitchen, Browse Recipes
- **Upgrade banner** — shown to Free users only

Auto-refreshes shopping count and expiring count every time the screen comes into focus.

---

## Meal Plan

The 7-day weekly view.

### What you see
- **Week header** — "This Week" with the week's start date
- **Day cards** — Monday → Sunday, each showing the meal slot rows (just dinner by default, or all three if Gold)
- **Today** is highlighted with a primary-coloured left border and a coloured day label
- **Locked days** (Free users, Thu–Sun) — greyed out with an "⭐ Gold" badge; tapping shows an upgrade prompt
- **Hint text** — "Tap any meal to swap it or view its recipe"
- **Upsell banner** (Free + has-meal-plan) — "Unlock the full week"

### Per-meal interactions
Tap any planned meal → an action sheet:
- **🔄 Swap meal** (Gold only) — regenerates that one slot via Claude
- **📖 View Recipe** — jumps to the Recipes tab and offers to AI-generate a recipe for that meal name

### Generate FAB
Bottom-anchored "✨ Generate 7-Day Plan" / "New Plan" button. For Gold users, opens the **Generate Modal** with options:
- **Mood** chips: comfort food, light & healthy, quick & easy, adventurous, hearty, indulgent, spicy
- **Cuisine** chips: 26 cuisines + "Any"
- **🌿 Use pantry items first** toggle — Claude factors in current inventory and prioritises using items that are expiring

For Free users, the FAB generates a 3-day plan immediately (no options modal).

### Pull-to-refresh
Standard refresh control to re-fetch the plan from the server.

### Backend
Generation calls Claude server-side with full user context (preferences, dietary restrictions, dislikes, household size, current inventory, meal slots, recent meal history for variety). Response is parsed, validated, and saved to DynamoDB. Successful generation also schedules a daily 5pm "what's for dinner?" notification.

---

## Recipes

A library of AI-generated, manually-entered, bookmarked, and imported recipes.

### Filters (top bar)
- **Type tabs**: All / ⭐ Saved / ✨ AI / ✏️ Manual / 🔗 Linked
- **Category chips** (second row): All categories / 18 categories — appetizer, side, soup, salad, poultry, beef, pork, seafood, pasta, eggs, baking, sandwich, vegetarian, vegan, dessert, snack, drinks, other

### Recipe cards
- Type pill (colour-coded: AI = primary, Manual = purple, Saved = gold, Imported = teal)
- 👍/👎 rating icon if rated
- Recipe name, category emoji + label, cook time
- ⭐/☆ favorite toggle

### Recipe detail modal
- Type badge + category badge
- Source link (for bookmarked/imported recipes — opens in browser)
- Meta row: prep time, cook time, servings
- Ingredients (bulleted)
- Instructions (numbered)
- Notes
- Tags
- Action buttons: 🛒 add ingredients to shopping list, ⭐ favorite, 🗑️ delete
- 👍 / 👎 rating bar at bottom

### "Add Recipe" FAB → action sheet
Three ways to add a recipe:

1. **✨ Generate with AI** (Gold only)
   Opens a small modal — type a meal name, Claude writes the full recipe (ingredients, steps, prep/cook time, servings, category, tags). The Recipes tab also accepts a `?generate=` URL param so other screens (Home, Meal Plan) can deep-link straight into AI generation for a specific meal.

2. **🔗 Link a recipe**
   Paste any URL + a name. Two options:
   - **🔖 Save link only** — bookmarks the URL with the name (no AI cost)
   - **✨ Import full recipe** (Gold only) — Claude fetches the URL, parses ingredients/steps/timings, and saves a complete imported recipe. Works with regular recipe sites and TikTok video pages.

3. **✏️ Add manually**
   Full form: name, category, prep time, cook time, servings, dynamic ingredient list (add/remove rows), dynamic step list, notes.

### Other interactions
- Tap a recipe → detail modal
- Tap the ⭐ — toggles favorite without opening the detail
- Pull-to-refresh re-fetches the list

---

## Kitchen (Gold only)

Pantry / fridge / freezer inventory tracking. Free users see a paywall card.

### What you see
- **Expiring soon banner** — horizontal scroll of items expiring within 5 days, colour-coded (red ≤ 2 days, orange ≤ 5 days, green otherwise)
- **Location filter tabs** — 📦 All + a tab per storage location (fridge, freezer, pantry, cupboard by default + any user-created custom locations) + a "+" tab to add a new location
- **Item count** — "{n} items"
- **Item cards** — quantity badge, name, optional shelf/section, expiry pill, ⭐ if it's a "staple" item

### Item interactions
- Tap → action sheet (Edit / Delete)
- Long-press a custom location tab → option to delete the location

### Add to Kitchen FAB → action sheet
1. **➕ Add manually** — full form: name, location chip-picker, shelf/section, quantity + unit (17 unit options: g, kg, ml, L, oz, lb, cups, tbsp, tsp, slices, can, bottle, bag, box, bunch, servings, units), expiry date picker, ★ "staple item" toggle
2. **📊 Scan barcode** — opens the rear camera; supports EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, QR. Hits an Open Food Facts lookup server-side; on success, pre-fills the add form with the product name and brand
3. **📷 Snap a photo** — point at your fridge/pantry; Claude vision identifies items and quantities, opens the Confirm Scan modal so you can deselect any incorrect ones before adding
4. **🧾 Scan a receipt** — same flow but parses a grocery receipt; defaults the destination to "pantry"

### Confirm Scan modal
After photo or receipt scan, shows the list of detected items as checkboxes, lets you choose the destination location, and bulk-adds everything in one call.

### Custom locations
Users can add their own locations beyond the 4 defaults (e.g. "Garage freezer", "Wine rack"). Stored on the user record so they sync across devices. Long-press a custom tab to delete it (existing items in that location are preserved, just the tab disappears).

### Sorting
Items sort by expiry date (soonest first), then alphabetically.

### Expiry warnings
Adding or editing an item with an expiry date schedules a local notification:

- **3+ days out** — fires at 9am, 2 days before expiry
- **2 days out / tomorrow / today** — fires immediately with a tailored message ("expires in 2 days", "expires tomorrow", "expires today — use it now!")
- **Already expired** — no notification (the expiring-soon banner at the top of the Kitchen tab handles this visually)

Deleting the item or clearing its expiry date cancels the scheduled notification.

---

## Shopping List

Auto-populated from generated meal plans, plus manual additions (Gold).

### What you see
- **Header** — "Shopping List", "{n} items to buy"
- **Action buttons** (Gold only): 📦 Kitchen (move checked items to inventory), Clear checked, + Add
- **Items grouped by category** — produce, meat, seafood, dairy, bakery, frozen, pantry, beverages, snacks, other (with emoji headers)
- Each row: checkbox, item name, "manual" badge if added by user (vs. auto-generated by a meal plan)

### Interactions
- Tap an item → toggles checked (Gold only — Free users have a read-only list)
- Long-press an item (Gold) → confirmation to delete
- Pull-to-refresh re-fetches

### Add item form (Gold)
- Item name input
- Category pill — tap to expand a grid of all 10 categories

### Move to Kitchen modal (Gold)
After checking items off, the "📦 Kitchen" button opens a modal that:
- Shows all checked items as toggleable checkboxes
- Lets you pick the destination location (fridge / freezer / pantry / cupboard / any custom)
- Bulk-adds them to inventory and clears them from the shopping list in one action

### Empty state
"Your list is empty — Generate a meal plan to auto-populate, or tap + Add to add items manually."

---

## Settings

A modal screen reached via the avatar button on the Home screen.

### User badge
- Avatar (uploads an image — square crop, stored in S3, presigned URL refreshes automatically)
- Name, email
- Tier badge ("⭐ Gold Member" / "🆓 Free Plan")
- Comp expiry date if applicable

### Upgrade banner
Shown to Free users — taps open an upgrade alert (placeholder until payment is wired up).

### Appearance
- **Colour mode** toggle: ☀️ Light / 📱 System / 🌙 Dark
- **Theme picker** — opens a sheet with all available colour palettes shown as swatches; Gold-only themes are shown but locked for Free users

### My Preferences
Each row jumps to the onboarding flow pre-populated with current values:
- 🍽️ Food Preferences (skill level + cook time summary)
- 🥗 Dietary Restrictions (first 3 + count)
- 👨‍👩‍👧‍👦 Household Members (count)
- 🍽️ Meal Slots — opens a dedicated modal (Gold: multi-select; Free: radio with upgrade hint)

### Account
- ⭐ Upgrade to Gold (Free) / ⭐ Meally Gold info (Gold)
- 🚪 Sign Out — confirms before logging out

### About
- 📄 Privacy Policy
- 📋 Terms of Service
- Version + copyright

---

## Cross-cutting features

### Themes
A multi-theme system with light/dark/system modes per theme. The default theme is free; additional palettes are Gold-locked. Theme + mode preferences persist across launches.

### Animations & feedback
- **FadeInItem** — list items fade in on mount with a small stagger
- **PressableScale** — buttons subtly scale on press
- **Skeleton loaders** — per-screen skeleton variants while data loads (Meal Plan, Recipes, Kitchen, Shopping)
- **Toast** — top-anchored success/error/info toasts via a `useToast()` hook
- **Haptics** — light, medium, heavy, success, error, warning patterns on every meaningful interaction

### Navigation
Expo Router with three groups:
- `(auth)` — login, register, verify, forgot-password
- `(onboarding)` — multi-step preferences
- `(tabs)` — the five main tabs

Plus modal screens: Settings, Privacy Policy, Terms.

A custom tab bar replaces the default Expo Router tab bar for tighter visual control.

### Notifications
- **Local notifications only** (no push) — scheduled on the device
- **Daily meal reminder** — 5pm, scheduled when a plan is generated; cancelled and rescheduled on each new plan
- **Expiry warnings** — scheduled per inventory item:
  - Item expires in 3+ days → notification fires at 9am, 2 days before expiry
  - Item expires in 0–2 days → notification fires immediately ("expires today / tomorrow / in 2 days")
  - Item already expired → no notification (the in-app expiring banner handles it)
- Permission requested once on app launch; gracefully no-ops if declined
- Android channel "Meally Reminders" set up on launch (required for Android 8+)

---

## Backend (AWS SAM)

### Cognito
Email-based user pool with email verification. Password policy: 8+ chars, mixed case, numbers. ID token TTL: 1 day; refresh token: 30 days.

### S3
`meally-avatars-{accountId}` bucket — private, lifecycle rule deletes orphaned avatars after 30 days of being non-current.

### DynamoDB tables
| Table | Keys | Notes |
|---|---|---|
| `meally-users` | userId | One-to-one with Cognito user |
| `meally-meal-plans` | userId + planId | Current plan per user |
| `meally-recipes` | userId + recipeId | All saved recipes |
| `meally-shopping-list` | userId + itemId | Current shopping list |
| `meally-inventory` | userId + itemId | + GSIs on `location` and `expiryDate` for fast filtering |
| `meally-meal-history` | userId + mealDate | TTL enabled for auto-cleanup |
| `meally-household` | userId + memberId | Per-member dietary info |

All tables use on-demand billing.

### Lambda functions
| Function | Routes |
|---|---|
| `meally-users` | `GET/PUT/DELETE /users/me`, `POST /users/me/avatar` |
| `meally-meal-plans` | `GET/POST/PUT /meal-plans/current`, `PUT /meal-plans/current/days/{day}` |
| `meally-recipes` | `GET/POST /recipes`, `GET/PUT/DELETE /recipes/{recipeId}`, `POST /recipes/generate`, `GET /recipes/favorites` |
| `meally-shopping-list` | `GET/POST /shopping-list`, `PUT/DELETE /shopping-list/{itemId}`, `DELETE /shopping-list?scope=...` |
| `meally-inventory` | `GET/POST /inventory`, `GET /inventory/location/{loc}`, `GET /inventory/expiring`, `POST /inventory/bulk`, `PUT/DELETE /inventory/{itemId}`, `GET /inventory/barcode/{barcode}`, `POST /inventory/receipt`, `POST /inventory/photo` |
| `meally-meal-history` | `GET/POST /meal-history`, `DELETE /meal-history/{mealDate}`, `DELETE /meal-history` |
| `meally-household` | `GET/POST /household`, `PUT/DELETE /household/{memberId}` |

All routes (except auth) are protected by the Cognito authorizer. The `meally-meal-plans`, `meally-recipes`, and `meally-inventory` functions read the Anthropic API key from SSM Parameter Store at `/meally/anthropic-api-key`.

### AI usage
Claude is called server-side for:
- **Meal plan generation** — full week of meals tailored to all user prefs + inventory
- **Single-day regeneration** — replaces one meal slot
- **Recipe generation** — writes a full recipe from a meal name
- **Recipe import** — fetches a URL and parses its content
- **Photo scanning** — vision-based identification of pantry/fridge contents
- **Receipt scanning** — vision-based parsing of grocery receipts

---

## Built but not yet exposed

The following have backend APIs and (in some cases) frontend stores, but no UI:

- **Household members screen** — full CRUD API exists; only "household size" (a number) is captured in onboarding. A dedicated screen to add per-member names, allergies, and dietary restrictions is not built yet.
- **Meal history screen** — API + store exist; nothing renders the history.
- **Delete account flow** — `DELETE /users/me` exists; no Settings entry.
- **In-app purchases / Gold upgrade** — Upgrade buttons across the app show a placeholder alert. No RevenueCat / StoreKit / Google Play Billing integration yet.
