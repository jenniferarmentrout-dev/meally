# Meally — Design Brief

This brief scopes a focused design engagement for the Meally beta. It assumes a designer with mobile product experience joins as a contractor or short-term collaborator. The goal is to lift Meally from "competent and clean" to "recognisably premium" without an everything-redesign that would slow down shipping.

---

## At a glance

| | |
|---|---|
| **Product** | Meally — an AI-assisted meal planning app for households |
| **Platform** | React Native / Expo (iOS + Android) |
| **Stage** | Closed beta (~25–50 testers expected) |
| **Engineering velocity** | Active — feature work continues weekly |
| **Engagement scope** | ~3–4 weeks of designer time |
| **Deliverables** | Brand identity sprint + 3 redesigned hero screens + a system the team can extend |

---

## What Meally does

Meally pairs a meal planner with an AI recipe assistant and a pantry tracker. The differentiating idea: **the app knows what's in the user's kitchen and plans around it.**

Five primary surfaces:
1. **Home** — greeting, today's meals, quick actions
2. **Meal Plan** — weekly calendar of planned meals, with regeneration
3. **Recipes** — library of AI-generated, manual, bookmarked, and URL-imported recipes
4. **Kitchen** (Gold-only) — pantry inventory with expiry tracking, barcode/photo/receipt scanning
5. **Shopping** — auto-populated from meal plan, exportable to Instacart

Plus standalone modals: "What can I make tonight?", Settings, Recipe Detail.

Two tiers: **Free** (3-day plans, no pantry, basic shopping) and **Gold $8.99/mo** (7-day plans, AI recipes, pantry, scanning, themes).

---

## The user

Two primary personas, both real among the beta cohort:

**The "I want to eat better but I'm overwhelmed" user** — busy, often parents, decision fatigue around food. They appreciate guidance but don't want to feel patronised. Sunday-afternoon meal planners. Want apps that feel calm and competent.

**The "I want to use what I already have" user** — frustrated by food waste, cost-conscious, or both. They love the pantry-aware angle. Often more technical, value efficiency over aesthetics — but they still notice when something feels cheap.

Both groups skew toward US-based, age 28–55, mixed gender, mixed cooking skill. Beta testers will reflect this — design should land with both.

---

## What's working today (don't break)

- **System fundamentals.** Theme tokens, light/dark/system mode, card rhythm, status chip colour-coding, skeleton loaders, toasts, haptics, motion entry (FadeInItem). The technical scaffolding is solid.
- **Information architecture.** The five-tab structure and the focus-mode editing pattern (Settings → specific preference, not the full wizard) are right.
- **Typography pair.** Playfair Display (display) + DM Sans (body) is appropriate for food/cooking and we'd like to keep it unless there's a strong reason otherwise.
- **Tier signalling.** Gold-tinted callouts and complexity chips do their job.

---

## What's thin (the brief in priority order)

1. **No imagery, anywhere.** Every recipe card is pure text. This is the single biggest gap and the one that makes Meally read as an indie utility rather than a finished product. *Whether you propose AI-generated thumbnails, curated stock, illustrated icons, or some hybrid is part of the engagement.*

2. **Emoji as primary iconography.** Practical but inconsistent across devices, and reads as informal. We need a decision: keep emoji as a deliberate language, or replace with a system (Lucide, Phosphor, or a small custom set).

3. **Empty states are emoji + heading + paragraph.** No illustration, no personality.

4. **Onboarding + tutorial carousel.** Currently five centered emoji + paragraph screens. Premium apps use illustrations or screenshots embedded in each carousel page.

5. **AI loading moments.** When Claude generates a recipe (~5–8 seconds), it's currently just an ActivityIndicator. This is a delight opportunity.

6. **No motion signature.** Things appear. Defined transitions could tie the whole product together.

---

## Goals for this engagement

By the end of the engagement, Meally should:

1. **Have a defensible visual identity** — palette, typography decisions, photography/illustration style, motion principles, iconography stance. Documented as a Figma file we can extend ourselves.
2. **Have three hero screens redesigned** (Home, Recipe Detail, "What can I make?") that demonstrate the new system in production-ready fidelity.
3. **Pass the "would I take this seriously?" test** for App Store reviewers and beta testers. We want users opening Meally to feel they're using a real product, not a hackathon prototype.

What we are explicitly NOT trying to do:

- Redesign every screen
- Rework the information architecture
- Replace the engineering team's component library
- Add a desktop / web app design

---

## Deliverables

### Phase 1 — Brand identity sprint (~10 working days)

- **Logo / wordmark.** We don't have a finished one today. Either accept "Meally" as a wordmark or propose a mark.
- **Palette decisions.** Audit the current themes and propose: keep, refine, or evolve. Document hex values, semantic roles, and dark-mode equivalents.
- **Typography review.** Confirm Playfair + DM Sans (or propose alternative if there's a strong reason). Define type scale.
- **Photography / illustration direction.** Decide and document — for recipe imagery especially. Single photography style? Illustration set? Mixed? Provide examples for: recipe thumbnail, recipe hero image, empty state, onboarding carousel.
- **Iconography decision.** Keep emoji deliberately, replace with a library, or hybrid. Justify and document.
- **Motion principles.** Document the "Meally feel" — entry, exit, loading, success states. Reference timing curves.

**Output:** A single Figma file we can use as the source of truth, plus a 1-page summary doc the engineering team can refer to without opening Figma.

### Phase 2 — Three hero screens (~5 working days)

Redesigned to production fidelity, light + dark mode, both iOS and Android safe-area variants:

1. **Home tab** — landing surface, sets the tone
2. **Recipe Detail modal** — where users spend the most time, biggest visual gap
3. **"What can I make?" modal** — our differentiator

Plus one **AI loading state** designed to spec — likely the recipe generation flow.

### Phase 3 — Handoff (~3 working days)

- Component library updated in Figma to match the new identity
- Walkthrough call with engineering (us) on each redesign — what's intentional, what's flexible
- Notes for adapting remaining screens (we apply the system to other surfaces ourselves over subsequent weeks)

---

## Reference apps

We've audited the meal-planning / recipe space. Here's how we read each:

| App | What we admire | What we don't want |
|---|---|---|
| **Yummly** | Strong food photography front-and-center | Crowded, ad-heavy, content-marketing feel |
| **NYT Cooking** | Editorial polish, beautiful recipe pages | Premium-publication tone is too elevated for our user |
| **Mealime** | Clean, minimal, decision-fatigue-aware | A bit clinical; under-leverages food imagery |
| **PlateJoy** | Polished onboarding, "feels like a service" | Overly rigid plan structure |
| **Whisk / Samsung Food** | Modern, image-heavy, social-feed energy | Too social-media; we're not a community product |
| **Paprika** | Recipe management depth | Visually dated, no personality |
| **AnyList** | Quietly competent | No identity at all |

**Adjacent inspiration** (not direct competitors but tonally interesting):
- **Headspace** — illustrated, warm, opinionated. Empty states + onboarding done well.
- **Strava** — confident motion language, performance + delight balance.
- **Things 3** — unobtrusive utility that still has personality.
- **Notion** — quiet but distinctly its own thing.

We're aiming for a place between **Mealime's clean competence** and **Headspace's warmth**. Not as cold as Apple Health, not as busy as Yummly.

---

## Constraints

### Technical
- React Native + Expo. Designs need to be implementable without ejecting to native. No reliance on bespoke native components.
- iOS 15+ and Android 10+ as minimums. Modern but not bleeding-edge.
- Theme system supports multiple palettes already — designs should fit the structure rather than break it.
- Existing typography (Playfair Display + DM Sans) is loaded via `@expo-google-fonts`. Adding a new font has a small but real performance cost.
- We use emojis today partly because they ship for free. If you replace them with an icon set, the icon set must be available as a React Native package or as exportable SVGs.

### Brand
- The name "Meally" is fixed.
- Friendly, never cute. Confident, never clinical. The user is competent — we're not teaching them to cook, we're making decisions easier.
- Tier distinction (Free vs Gold) needs to remain visible but not punitive.

### Business
- Beta product, not a flagship. Polish should feel earned, not over-invested.
- We're not at a budget where we can commission custom photography for hundreds of recipes. Solutions should be scalable to thousands of recipes generated by users.

---

## What you'll receive on day one

- Access to the running app via TestFlight / Expo Go (we'll send the link)
- The current Figma file (basic — mostly the theme palette, no full UI mockups). You'll likely rebuild from scratch.
- A walkthrough call with the founder + engineering lead (us) — 60 min
- The current `constants/theme.ts` file with Spacing, Radius, Typography, Shadows tokens — for reference, not as constraint
- Two existing docs:
  - `FEATURES.md` — every feature explained
  - `BETA_TESTING.md` — distribution mechanics
- This brief

---

## Process expectations

- **Async-first.** We work in different timezones; comment in Figma, summary docs over calls.
- **One sync per week** for the duration — 30 minutes, just to keep alignment.
- **Iterate fast on Phase 1.** We'd rather see three half-baked palette directions in week one than one polished direction in week three.
- **No surprises.** If you're rethinking something we said was off-limits, flag it before going deep.

---

## Success criteria

By the end:

- ✅ A beta tester opening Meally for the first time should feel they're using a "real" product, not a prototype.
- ✅ The engineering team can apply the new identity to a non-redesigned screen in under a day, without a designer.
- ✅ The recipe imagery question is resolved — we know what goes on every recipe card going forward.
- ✅ The onboarding + AI generation moments feel deliberately designed, not afterthoughts.
- ✅ The system is documented well enough to scale to features we haven't built yet.

---

## Open questions we'd like your perspective on

These aren't fully decided — we want a designer to weigh in:

1. **Photography vs illustration vs hybrid for recipe imagery?** AI-generated thumbnails (cheap, scalable, sometimes uncanny), curated stock (limited, can feel off-brand), or hand-drawn / illustrated style (most distinct, most expensive)?
2. **Emoji as a deliberate language, or replace?** We've leaned on emoji for fast development. Is "deliberate emoji use" a defensible style choice, or a tell?
3. **Logo decision.** Wordmark, mark, or both? "Meally" is a friendly word but not particularly graphic.
4. **Motion budget.** How much animation is right for a meal-planning app? It's not Strava, but it's not a banking app either.

---

## How to apply

Please share:
- Your portfolio, with any food / lifestyle / consumer mobile work highlighted
- A 200-word reaction to this brief — what excites you, what concerns you, what questions you'd ask before starting
- Availability and rate
- Two reference clients we can speak to

Reply to: [Jenny's preferred contact method].
