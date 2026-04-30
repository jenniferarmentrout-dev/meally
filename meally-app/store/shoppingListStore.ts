import { create } from 'zustand';
import { ShoppingItem, ShoppingCategory, RecipeIngredient } from '../types';
import { shoppingListApi } from '../services/api';
import { formatIngredient } from '../constants/units';

// ─── CATEGORY GUESSER ──────────────────────────────────────────────────────────
// Maps common ingredient words to a ShoppingCategory.
// Falls back to 'other' when nothing matches.

export function guessCategory(name: string): ShoppingCategory {
  const n = name.toLowerCase();

  if (/\b(apple|banana|orange|lemon|lime|berr|strawberr|blueberr|raspberry|grape|mango|pineapple|melon|peach|pear|plum|avocado|tomato|potato|onion|garlic|ginger|carrot|celery|broccoli|spinach|lettuce|kale|cucumber|capsicum|pepper|zucchini|courgette|mushroom|corn|pea|bean|asparagus|leek|cabbage|cauliflower|eggplant|aubergine|herb|basil|parsley|coriander|cilantro|mint|thyme|rosemary|chive|dill|chilli|chili|salad|vegetable|veggie|fruit|spring onion|bok choy|pak choi)\b/.test(n)) return 'produce';

  if (/\b(chicken|beef|pork|lamb|turkey|duck|bacon|ham|sausage|mince|steak|rib|veal|brisket|loin|chop|ground beef|ground pork|ground turkey|deli|salami|pepperoni|prosciutto|pancetta|chorizo|ground meat|meat)\b/.test(n)) return 'meat';

  if (/\b(fish|salmon|tuna|prawn|shrimp|crab|lobster|oyster|mussel|squid|scallop|cod|tilapia|snapper|bream|barramundi|flathead|sardine|anchovy|seafood|sashimi|calamari)\b/.test(n)) return 'seafood';

  if (/\b(milk|cream|butter|cheese|cheddar|mozzarella|parmesan|ricotta|brie|feta|gouda|yogurt|yoghurt|egg|margarine|sour cream|creme fraiche|custard|dairy|ghee|condensed milk|evaporated milk|whey|kefir)\b/.test(n)) return 'dairy';

  if (/\b(bread|roll|bun|bagel|croissant|muffin|pastry|biscuit|cookie|wrap|tortilla|pita|flatbread|loaf|sourdough|rye|brioche|crumpet|scone|cake|brownie|dough|bakery)\b/.test(n)) return 'bakery';

  if (/\b(frozen|ice cream|gelato|sorbet|popsicle|frozen pea|frozen corn|frozen veg|frozen meat|frozen fish|frozen pizza|hash brown)\b/.test(n)) return 'frozen';

  if (/\b(water|juice|soda|cola|lemonade|coffee|tea|wine|beer|cider|spirit|vodka|whiskey|rum|gin|tequila|kombucha|smoothie|milkshake|sports drink|energy drink|sparkling|mineral water|coconut water|drink|beverage)\b/.test(n)) return 'beverages';

  if (/\b(chip|crisp|cracker|popcorn|pretzel|nut|almond|cashew|walnut|pecan|pistachio|peanut|macadamia|trail mix|chocolate|candy|lolly|sweet|gummy|nougat|toffee|granola bar|protein bar|muesli bar|snack|dried fruit|raisin|sultana)\b/.test(n)) return 'snacks';

  if (/\b(rice|pasta|noodle|spaghetti|penne|fettuccine|macaroni|flour|sugar|salt|pepper|spice|paprika|cumin|turmeric|cinnamon|oregano|olive oil|vegetable oil|coconut oil|canola|vinegar|honey|maple syrup|sauce|soy sauce|fish sauce|oyster sauce|hoisin|teriyaki|worcestershire|hot sauce|sriracha|tabasco|ketchup|mustard|mayo|mayonnaise|relish|chutney|hummus|pesto|stock|broth|bouillon|canned|tinned|tin|jar|tomato paste|tomato sauce|coconut milk|coconut cream|chickpea|lentil|kidney bean|black bean|cannellini|baked bean|cereal|oat|oatmeal|granola|muesli|quinoa|couscous|polenta|cornmeal|bread crumb|panko|baking powder|baking soda|yeast|cocoa|cornstarch|cornflour|gelatin|vanilla|extract|seasoning)\b/.test(n)) return 'pantry';

  return 'other';
}

// ─── STATE SHAPE ───────────────────────────────────────────────────────────────

interface ShoppingListState {
  items:      ShoppingItem[];
  isLoading:  boolean;
  isDeleting: boolean;   // true while a delete is in flight; blocks focus re-fetch
  error:      string | null;

  // Actions
  fetchList:       () => Promise<void>;
  addItem:         (name: string, category?: ShoppingCategory) => Promise<void>;
  addIngredients:  (ingredients: RecipeIngredient[]) => Promise<number>; // returns count added
  toggleItem:      (itemId: string) => Promise<void>;
  deleteItem:      (itemId: string) => Promise<void>;
  clearItems:      (scope?: 'checked' | 'all' | 'plan') => Promise<void>;
  clearError:      () => void;
}

// ─── STORE ─────────────────────────────────────────────────────────────────────

export const useShoppingListStore = create<ShoppingListState>((set, get) => ({
  items:      [],
  isLoading:  false,
  isDeleting: false,
  error:      null,

  // ── Fetch shopping list ─────────────────────────────────────────────────────
  // Skips silently if a delete is in flight to avoid the race where:
  //   1. User confirms delete → optimistic removal
  //   2. Alert dismiss triggers useFocusEffect → fetchList
  //   3. fetchList returns stale server data that still contains the item
  fetchList: async () => {
    if (get().isDeleting) return;
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await shoppingListApi.get();
      if (error) throw new Error(error);
      set({ items: data ?? [] });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load shopping list' });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Add item ────────────────────────────────────────────────────────────────
  addItem: async (name, category = 'other') => {
    set({ error: null });
    try {
      const { data, error } = await shoppingListApi.addItem(name, category);
      if (error) throw new Error(error);
      if (data) {
        set((state) => ({ items: [...state.items, data] }));
      }
    } catch (err: any) {
      set({ error: err.message || 'Failed to add item' });
      throw err;
    }
  },

  // ── Add ingredients (from recipe) ───────────────────────────────────────────
  // Fires all API calls in parallel; uses guessCategory (based on the ingredient
  // name only, ignoring amount/unit) to assign categories.
  // Returns the count of items successfully added.
  addIngredients: async (ingredients) => {
    const clean = ingredients.filter((i) => i.name?.trim());
    const results = await Promise.all(
      clean.map((ing) => {
        const display  = formatIngredient(ing);
        const category = guessCategory(ing.name);
        return shoppingListApi
          .addItem(display, category)
          .then(({ data }) => data ?? null)
          .catch(() => null);
      })
    );
    const added = results.filter((d): d is ShoppingItem => d !== null);
    if (added.length > 0) {
      set((state) => ({ items: [...state.items, ...added] }));
    }
    return added.length;
  },

  // ── Toggle checked state ────────────────────────────────────────────────────
  // Optimistically updates the UI before the API call completes.
  toggleItem: async (itemId) => {
    const current = get().items.find((i) => i.itemId === itemId);
    if (!current) return;

    // Optimistic update
    set((state) => ({
      items: state.items.map((i) =>
        i.itemId === itemId ? { ...i, checked: !i.checked } : i
      )
    }));

    try {
      const { error } = await shoppingListApi.updateItem(itemId, { checked: !current.checked });
      if (error) throw new Error(error);
    } catch (err: any) {
      // Revert on failure
      set((state) => ({
        items: state.items.map((i) =>
          i.itemId === itemId ? { ...i, checked: current.checked } : i
        ),
        error: err.message || 'Failed to update item'
      }));
    }
  },

  // ── Delete item ─────────────────────────────────────────────────────────────
  // Optimistically removes the item, then calls the API.
  // isDeleting flag prevents useFocusEffect from re-fetching stale data during the call.
  deleteItem: async (itemId) => {
    set((state) => ({
      items: state.items.filter((i) => i.itemId !== itemId),
      isDeleting: true,
    }));
    try {
      const { error } = await shoppingListApi.deleteItem(itemId);
      if (error) throw new Error(error);
    } catch (err: any) {
      set({ error: err.message || 'Failed to delete item' });
      await get().fetchList(); // Re-fetch to restore correct state on failure
    } finally {
      set({ isDeleting: false });
    }
  },

  // ── Clear items ─────────────────────────────────────────────────────────────
  clearItems: async (scope = 'checked') => {
    set({ isLoading: true, error: null });
    try {
      const { error } = await shoppingListApi.clear(scope);
      if (error) throw new Error(error);
      await get().fetchList();
    } catch (err: any) {
      set({ error: err.message || 'Failed to clear list' });
    } finally {
      set({ isLoading: false });
    }
  },

  clearError: () => set({ error: null }),
}));

// ─── SELECTORS ─────────────────────────────────────────────────────────────────

export const useUncheckedCount = () =>
  useShoppingListStore((state) => state.items.filter((i) => !i.checked).length);
