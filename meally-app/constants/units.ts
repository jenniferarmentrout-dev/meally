/**
 * Shared unit list used by recipes (structured ingredients) and kitchen inventory.
 * Free-text units are also allowed — the dropdown is just a convenience.
 */

export const UNITS = [
  'units',
  // Weight
  'g', 'kg', 'mg', 'oz', 'lb',
  // Volume
  'ml', 'L', 'cup', 'cups', 'tbsp', 'tsp',
  // Imprecise
  'pinch', 'dash',
  // Counts
  'slices', 'cloves', 'sprigs', 'leaves', 'stalks',
  // Containers
  'can', 'bottle', 'bag', 'box', 'bunch', 'jar', 'packet',
  // Servings
  'servings',
] as const;

export type Unit = typeof UNITS[number];

// ─── Formatting ───────────────────────────────────────────────────────────────

/**
 * Renders a number for display: drops trailing zeros, keeps up to 2 decimals.
 * 2     → "2"
 * 1.5   → "1.5"
 * 0.25  → "0.25"
 * 1.333 → "1.33"
 */
export function formatAmount(n: number): string {
  if (Number.isInteger(n)) return n.toString();
  return n.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Renders a structured ingredient as a single readable string.
 * { 2, "tbsp", "olive oil" }    → "2 tbsp olive oil"
 * { 2, null,  "large eggs" }    → "2 large eggs"
 * { null, null, "salt to taste"} → "salt to taste"
 */
export function formatIngredient(ing: {
  amount: number | null;
  unit:   string | null;
  name:   string;
}): string {
  const parts: string[] = [];
  if (ing.amount !== null && ing.amount !== undefined) parts.push(formatAmount(ing.amount));
  if (ing.unit) parts.push(ing.unit);
  if (ing.name) parts.push(ing.name);
  return parts.join(' ').trim();
}

// ─── Parsing (legacy / safety net) ────────────────────────────────────────────

/**
 * Parses a free-form ingredient string into structured fields.
 * Used only as a fallback for legacy recipes (string[] in DB) — new entries
 * come in pre-structured from the form or from Claude.
 *
 * Examples that parse cleanly:
 *   "2 tbsp olive oil"   → { 2, "tbsp", "olive oil" }
 *   "1.5 lbs chicken"    → { 1.5, "lb", "chicken" }    (lbs → lb)
 *   "1/2 cup flour"      → { 0.5, "cup", "flour" }
 *   "1 1/2 cups milk"    → { 1.5, "cups", "milk" }
 *   "200g pasta"         → { 200, "g", "pasta" }
 *
 * Examples that fall back to name-only:
 *   "salt to taste"      → { null, null, "salt to taste" }
 *   "a pinch of salt"    → { null, null, "a pinch of salt" }
 */
export function parseIngredientString(raw: string): {
  amount: number | null;
  unit:   string | null;
  name:   string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { amount: null, unit: null, name: '' };

  // Match leading number — supports: "200", "1.5", "1/2", "1 1/2"
  // Also matches stuck-together unit like "200g" by treating digits and trailing letters separately.
  const stuckMatch = trimmed.match(/^(\d+\.?\d*)([a-zA-Z]+)\s+(.*)$/);
  if (stuckMatch) {
    const amount = parseFloat(stuckMatch[1]);
    const unit   = normaliseUnit(stuckMatch[2]);
    const name   = stuckMatch[3].trim();
    if (unit) return { amount, unit, name };
  }

  const numMatch = trimmed.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+\.?\d*)\s+(.*)$/);
  if (!numMatch) {
    return { amount: null, unit: null, name: trimmed };
  }

  const amount = parseAmountString(numMatch[1]);
  const rest   = numMatch[2];
  if (amount === null) {
    return { amount: null, unit: null, name: trimmed };
  }

  // Try to extract a recognized unit as the next token
  const unitMatch = rest.match(/^(\S+)\s+(.*)$/);
  if (unitMatch) {
    const unit = normaliseUnit(unitMatch[1]);
    if (unit) {
      return { amount, unit, name: unitMatch[2].trim() };
    }
  }

  // No recognized unit — amount + name only
  return { amount, unit: null, name: rest.trim() };
}

/**
 * Parses an amount string typed by a user.
 * Supports: "2", "1.5", "1/2", "1 1/2"
 * Returns null for empty/invalid input.
 */
export function parseAmountInput(str: string): number | null {
  if (!str.trim()) return null;
  return parseAmountString(str);
}

function parseAmountString(str: string): number | null {
  // Mixed: "1 1/2"
  const mixed = str.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const [, whole, num, den] = mixed;
    return parseInt(whole, 10) + parseInt(num, 10) / parseInt(den, 10);
  }
  // Fraction: "1/2"
  const frac = str.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const [, num, den] = frac;
    return parseInt(num, 10) / parseInt(den, 10);
  }
  // Decimal / integer
  const n = parseFloat(str);
  return Number.isFinite(n) ? n : null;
}

/**
 * Normalises common unit aliases to our canonical form.
 * Returns null if the candidate isn't a recognised unit.
 */
function normaliseUnit(candidate: string): string | null {
  const c = candidate.toLowerCase().replace(/\.$/, '');  // strip trailing period

  const aliases: Record<string, string> = {
    grams:       'g',
    gram:        'g',
    kilogram:    'kg',
    kilograms:   'kg',
    milligram:   'mg',
    milligrams:  'mg',
    ounce:       'oz',
    ounces:      'oz',
    pound:       'lb',
    pounds:      'lb',
    lbs:         'lb',
    milliliter:  'ml',
    milliliters: 'ml',
    millilitre:  'ml',
    millilitres: 'ml',
    liter:       'L',
    liters:      'L',
    litre:       'L',
    litres:      'L',
    l:           'L',
    tablespoon:  'tbsp',
    tablespoons: 'tbsp',
    tbs:         'tbsp',
    teaspoon:    'tsp',
    teaspoons:   'tsp',
    clove:       'cloves',
    sprig:       'sprigs',
    leaf:        'leaves',
    stalk:       'stalks',
    slice:       'slices',
    serving:     'servings',
  };

  if (aliases[c]) return aliases[c];
  if ((UNITS as readonly string[]).includes(c)) return c;
  return null;
}
