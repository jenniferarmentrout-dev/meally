// ─── USER ──────────────────────────────────────────────────────────────────────

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface UserPreferences {
  dietaryRestrictions: string[];
  cuisinePreferences: string[];
  dislikes: string[];
  cookingSkillLevel: 'beginner' | 'intermediate' | 'advanced';
  avgCookTimeMinutes: number;
  mealRepeatPreference: 'avoid_repeats' | 'some_variety' | 'no_preference';
  mealSlots: MealSlot[];
}

export interface User {
  userId: string;
  email: string;
  name: string;
  avatarUrl?: string;           // presigned S3 URL, refreshed on every GET /users/me
  subscriptionTier: 'free' | 'gold';
  compAccount: boolean;
  compExpiry?: string;          // ISO date — absent means permanent comp
  householdSize: number;
  timezone: string;
  preferences: UserPreferences;
  storageLocations: string[];   // user-defined custom locations (beyond the 4 defaults)
  tutorialCompletedAt: string | null;  // ISO timestamp; null until first-time carousel is dismissed
  createdAt: string;
  updatedAt: string;
}

// ─── MEAL PLAN ─────────────────────────────────────────────────────────────────

export type DayOfWeek =
  | 'monday' | 'tuesday' | 'wednesday' | 'thursday'
  | 'friday' | 'saturday' | 'sunday';

export interface DayMeals {
  breakfast?: string;
  lunch?: string;
  dinner?: string;
}

export interface MealPlan {
  userId: string;
  planId: string;
  weekStartDate: string;
  days: DayOfWeek[];
  mealSlots: MealSlot[];
  monday?: DayMeals;
  tuesday?: DayMeals;
  wednesday?: DayMeals;
  thursday?: DayMeals;
  friday?: DayMeals;
  saturday?: DayMeals;
  sunday?: DayMeals;
  createdAt: string;
  updatedAt: string;
}

export interface GenerateMealPlanRequest {
  mood?: string;
  cuisine?: string;
  wasteReduction?: boolean;
}

export type RecipeComplexity = 'easy' | 'medium' | 'advanced';

/**
 * "What can I make tonight" — a single meal idea returned by the
 * suggestions endpoint. Not a full recipe; the user can tap "View recipe"
 * to generate the full version via /recipes/generate.
 */
export interface MealSuggestion {
  name:                  string;
  blurb:                 string;
  estimatedTime:         string;             // human-readable ("25 minutes")
  estimatedTimeMinutes:  number | null;      // numeric for sortability
  complexity:            RecipeComplexity;   // calibrated to user's cookingSkillLevel
  usesPantryItems:       string[];
  missingItems:          string[];
}

export interface SuggestMealsRequest {
  timeBudgetMinutes?: number;
  mood?:              string;
  mealSlot?:          MealSlot;
}

// ─── RECIPE ────────────────────────────────────────────────────────────────────

export type RecipeType = 'generated' | 'manual' | 'bookmarked' | 'imported';
export type RecipeRating = 'up' | 'down' | null;

export type RecipeCategory =
  | 'appetizer' | 'side' | 'soup' | 'salad'
  | 'poultry' | 'beef' | 'pork' | 'seafood'
  | 'pasta' | 'eggs' | 'baking' | 'sandwich'
  | 'vegetarian' | 'vegan'
  | 'dessert' | 'snack' | 'drinks' | 'other';

/**
 * Structured ingredient. amount + unit are optional so things like
 * "salt to taste" or "2 large eggs" can still be expressed.
 *
 * Recipes scale at view time by multiplying amount where it's set;
 * rows where amount is null render unchanged.
 */
export interface RecipeIngredient {
  amount: number | null;
  unit:   string | null;
  name:   string;
}

/**
 * AI-estimated nutrition for the entire recipe (totals, not per-serving).
 * Per-serving values are computed at display time as total / servings.
 *
 * All values are estimates with ~10–15% variance — not suitable for medical
 * tracking. Stored only when nutrition has been calculated for a recipe.
 */
export interface RecipeNutrition {
  calories:  number;   // kcal, total for the whole recipe
  protein_g: number;
  carbs_g:   number;
  fat_g:     number;
  fiber_g:   number;
  sugar_g:   number;
  sodium_mg: number;
}

export interface Recipe {
  userId: string;
  recipeId: string;
  name: string;
  type: RecipeType;
  category: RecipeCategory | null;
  complexity: RecipeComplexity | null;
  prepTime: string | null;
  cookTime: string | null;
  servings: number | null;
  ingredients: RecipeIngredient[];
  steps: string[];
  tags: string[];
  collections: string[];
  notes: string;
  isFavorite: boolean;
  rating: RecipeRating;
  sourceUrl: string | null;
  nutrition: RecipeNutrition | null;
  createdAt: string;
  updatedAt: string;
  lastMadeAt: string | null;
}

export interface CreateRecipeRequest {
  type: RecipeType;
  name?: string;
  category?: RecipeCategory;
  complexity?: RecipeComplexity;
  prepTime?: string;
  cookTime?: string;
  servings?: number;
  ingredients?: RecipeIngredient[];
  steps?: string[];
  tags?: string[];
  collections?: string[];
  notes?: string;
  sourceUrl?: string;
}

// ─── SHOPPING LIST ─────────────────────────────────────────────────────────────

export type ShoppingCategory =
  | 'produce' | 'meat' | 'seafood' | 'dairy' | 'bakery'
  | 'frozen' | 'pantry' | 'beverages' | 'snacks' | 'other';

export interface ShoppingItem {
  userId: string;
  itemId: string;
  name: string;
  category: ShoppingCategory;
  checked: boolean;
  addedBy: 'plan' | 'manual';
  addedAt: string;
  updatedAt: string;
}

// ─── INVENTORY ─────────────────────────────────────────────────────────────────

// Locations are user-defined strings. Defaults: fridge, freezer, pantry, cupboard.
export type InventoryLocation = string;

export interface InventoryItem {
  userId: string;
  itemId: string;
  name: string;
  location: InventoryLocation;
  shelf: string;
  quantity: number;
  unit: string;
  expiryDate: string | null;
  isStaple: boolean;
  lowStockThreshold: number | null;
  addedAt: string;
  updatedAt: string;
}

export interface AddInventoryItemRequest {
  name: string;
  location: InventoryLocation;
  shelf?: string;
  quantity?: number;
  unit?: string;
  expiryDate?: string;
  isStaple?: boolean;
  lowStockThreshold?: number;
}

export interface BarcodeResult {
  found: boolean;
  barcode: string;
  name?: string;
  brand?: string;
  quantity?: string;
  imageUrl?: string;
}

export interface PhotoScanResult {
  items: Array<{ name: string; quantity: number; unit: string; location: string }>;
  count: number;
  location: string;
}

export interface ReceiptScanResult {
  items: Array<{ name: string; quantity: number; unit: string }>;
  count: number;
}

// ─── MEAL HISTORY ──────────────────────────────────────────────────────────────

export interface MealHistoryEntry {
  userId: string;
  mealDate: string;
  mealName: string;
  recipeId?: string;
  addedAt: string;
}

// ─── HOUSEHOLD ─────────────────────────────────────────────────────────────────

export interface HouseholdMember {
  userId: string;
  memberId: string;
  name: string;
  avatar: string;
  dietaryRestrictions: string[];
  allergies: string[];
  createdAt: string;
  updatedAt: string;
}

// ─── API ───────────────────────────────────────────────────────────────────────

export interface ApiError {
  error: string;
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  statusCode: number;
}
