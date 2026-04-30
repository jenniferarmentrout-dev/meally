import { RecipeCategory } from '@/types';

// ─── VALID SET ──────────────────────────────────────────────────────────────────

export const VALID_CATEGORIES = new Set<RecipeCategory>([
  'appetizer', 'side', 'soup', 'salad',
  'poultry', 'beef', 'pork', 'seafood',
  'pasta', 'eggs', 'baking', 'sandwich',
  'vegetarian', 'vegan',
  'dessert', 'snack', 'drinks', 'other',
]);

// ─── ALIAS MAP ──────────────────────────────────────────────────────────────────
// Maps common Claude-generated free-form values → canonical RecipeCategory.
// Keys are already lowercased.
// Also remaps removed meal-time categories so old DB records migrate cleanly.

const CATEGORY_ALIASES: Record<string, RecipeCategory> = {
  // legacy meal-time → best food-type equivalent
  'breakfast': 'eggs',
  'brunch':    'eggs',
  'lunch':     'sandwich',
  'dinner':    'other',
  // drinks
  'drink':      'drinks',
  'beverage':   'drinks',
  'beverages':  'drinks',
  'cocktail':   'drinks',
  'cocktails':  'drinks',
  'mocktail':   'drinks',
  'mocktails':  'drinks',
  'smoothie':   'drinks',
  'smoothies':  'drinks',
  'juice':      'drinks',
  'juices':     'drinks',
  'milkshake':  'drinks',
  'shake':      'drinks',
  'tea':        'drinks',
  'coffee':     'drinks',
  'wine':       'drinks',
  'beer':       'drinks',

  // poultry
  'chicken':    'poultry',
  'turkey':     'poultry',
  'duck':       'poultry',
  'quail':      'poultry',

  // beef
  'steak':      'beef',
  'burger':     'beef',
  'burgers':    'beef',
  'mince':      'beef',

  // pork
  'bacon':      'pork',
  'ham':        'pork',
  'sausage':    'pork',
  'sausages':   'pork',
  'ribs':       'pork',

  // seafood
  'fish':       'seafood',
  'shellfish':  'seafood',
  'shrimp':     'seafood',
  'prawns':     'seafood',
  'salmon':     'seafood',
  'tuna':       'seafood',
  'crab':       'seafood',
  'lobster':    'seafood',
  'scallops':   'seafood',
  'squid':      'seafood',
  'calamari':   'seafood',

  // pasta
  'noodle':     'pasta',
  'noodles':    'pasta',
  'ramen':      'pasta',
  'spaghetti':  'pasta',
  'linguine':   'pasta',
  'fettuccine': 'pasta',
  'penne':      'pasta',
  'risotto':    'pasta',

  // soup
  'stew':       'soup',
  'chowder':    'soup',
  'bisque':     'soup',
  'broth':      'soup',
  'chili':      'soup',
  'curry':      'soup',

  // dessert
  'cake':       'dessert',
  'cakes':      'dessert',
  'cookie':     'dessert',
  'cookies':    'dessert',
  'pie':        'dessert',
  'tart':       'dessert',
  'pudding':    'dessert',
  'mousse':     'dessert',
  'brownie':    'dessert',
  'brownies':   'dessert',
  'muffin':     'dessert',
  'muffins':    'dessert',
  'donut':      'dessert',
  'donuts':     'dessert',
  'doughnut':   'dessert',
  'cupcake':    'dessert',
  'cupcakes':   'dessert',
  'cheesecake': 'dessert',
  'trifle':     'dessert',

  // eggs
  'egg':        'eggs',
  'omelette':   'eggs',
  'omelet':     'eggs',
  'frittata':   'eggs',
  'shakshuka':  'eggs',
  'quiche':     'eggs',
  'scrambled':  'eggs',
  'poached':    'eggs',

  // baking
  'pancake':    'baking',
  'pancakes':   'baking',
  'waffle':     'baking',
  'waffles':    'baking',
  'bread':      'baking',
  'loaf':       'baking',
  'scone':      'baking',
  'scones':     'baking',
  'croissant':  'baking',
  'porridge':   'baking',
  'oatmeal':    'baking',
  'granola':    'baking',
  'cereal':     'baking',

  // sandwich
  'sandwich':   'sandwich',
  'wrap':       'sandwich',
  'taco':       'sandwich',
  'tacos':      'sandwich',
  'burrito':    'sandwich',
  'burritos':   'sandwich',
  'quesadilla': 'sandwich',
  'pita':       'sandwich',
  'sub':        'sandwich',
  'roll':       'sandwich',
  'hotdog':     'sandwich',
  'hot dog':    'sandwich',

  // appetizer
  'starter':    'appetizer',
  'starters':   'appetizer',
  'dip':        'appetizer',
  'dips':       'appetizer',
  'finger food':'appetizer',

  // snack
  'snacks':     'snack',
  'chips':      'snack',
  'crackers':   'snack',

  // side
  'sides':      'side',
  'side dish':  'side',
};

// ─── NORMALIZE ──────────────────────────────────────────────────────────────────

/**
 * Converts a raw category string (from Claude or user input) to the nearest
 * valid RecipeCategory.  Returns null for null/empty input.
 * Falls back to 'other' for unrecognised values rather than dropping the recipe.
 */
export function normalizeCategory(raw: string | null | undefined): RecipeCategory | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (VALID_CATEGORIES.has(lower as RecipeCategory)) return lower as RecipeCategory;
  if (CATEGORY_ALIASES[lower]) return CATEGORY_ALIASES[lower];
  return 'other';
}

/**
 * Given a recipe's tags array, returns every RecipeCategory that any tag maps to.
 * Used for tag-based category rollup in the filter bar.
 */
export function tagCategories(tags: string[]): Set<RecipeCategory> {
  const result = new Set<RecipeCategory>();
  for (const tag of tags) {
    const cat = normalizeCategory(tag);
    if (cat && cat !== 'other') result.add(cat);
  }
  return result;
}
