import { create } from 'zustand';
import { Recipe } from '../types';
import { recipesApi } from '../services/api';
import { normalizeCategory } from '@/utils/categories';

// Ensure every recipe coming from the server has a valid, normalised category.
function normalizeRecipe(r: Recipe): Recipe {
  return { ...r, category: normalizeCategory(r.category) };
}

// ─── STATE SHAPE ───────────────────────────────────────────────────────────────

interface RecipesState {
  recipes:     Recipe[];
  isLoading:   boolean;
  isGenerating: boolean;
  error:       string | null;

  // Actions
  fetchRecipes:        () => Promise<void>;
  fetchFavorites:      () => Promise<void>;
  generateRecipe:      (mealName: string) => Promise<Recipe>;
  calculateNutrition:  (recipeId: string) => Promise<Recipe>;
  toggleFavorite:      (recipeId: string) => Promise<void>;
  rateRecipe:          (recipeId: string, rating: 'up' | 'down' | null) => Promise<void>;
  deleteRecipe:        (recipeId: string) => Promise<void>;
  clearError:          () => void;
}

// ─── STORE ─────────────────────────────────────────────────────────────────────

export const useRecipesStore = create<RecipesState>((set, get) => ({
  recipes:     [],
  isLoading:   false,
  isGenerating: false,
  error:       null,

  // ── Fetch all recipes ───────────────────────────────────────────────────────
  fetchRecipes: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await recipesApi.list();
      if (error) throw new Error(error);
      set({ recipes: (data ?? []).map(normalizeRecipe) });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load recipes' });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Fetch favorites only ────────────────────────────────────────────────────
  fetchFavorites: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await recipesApi.favorites();
      if (error) throw new Error(error);
      set({ recipes: (data ?? []).map(normalizeRecipe) });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load favorites' });
    } finally {
      set({ isLoading: false });
    }
  },

  // ── Generate a recipe via Claude ────────────────────────────────────────────
  // Returns the generated recipe so callers can open the detail view directly.
  generateRecipe: async (mealName) => {
    set({ isGenerating: true, error: null });
    try {
      const { data, error } = await recipesApi.generate(mealName);
      if (error || !data) throw new Error(error || 'Failed to generate recipe');

      const recipe = normalizeRecipe(data);

      // Add or replace the recipe in the local list
      set((state) => {
        const exists = state.recipes.find((r) => r.recipeId === recipe.recipeId);
        return {
          recipes: exists
            ? state.recipes.map((r) => r.recipeId === recipe.recipeId ? recipe : r)
            : [recipe, ...state.recipes],
        };
      });

      return recipe;
    } catch (err: any) {
      set({ error: err.message || 'Failed to generate recipe' });
      throw err;
    } finally {
      set({ isGenerating: false });
    }
  },

  // ── Calculate nutrition for an existing recipe ──────────────────────────────
  // Calls Claude server-side to estimate nutrition, persists it on the recipe,
  // and returns the updated recipe so the detail view can re-render.
  calculateNutrition: async (recipeId) => {
    try {
      const { data, error } = await recipesApi.calculateNutrition(recipeId);
      if (error || !data) throw new Error(error || 'Failed to calculate nutrition');

      const recipe = normalizeRecipe(data);
      set((state) => ({
        recipes: state.recipes.map((r) => r.recipeId === recipeId ? recipe : r),
      }));
      return recipe;
    } catch (err: any) {
      set({ error: err.message || 'Failed to calculate nutrition' });
      throw err;
    }
  },

  // ── Toggle favourite ────────────────────────────────────────────────────────
  toggleFavorite: async (recipeId) => {
    const recipe = get().recipes.find((r) => r.recipeId === recipeId);
    if (!recipe) return;

    const newValue = !recipe.isFavorite;

    // Optimistic update
    set((state) => ({
      recipes: state.recipes.map((r) =>
        r.recipeId === recipeId ? { ...r, isFavorite: newValue } : r
      ),
    }));

    try {
      await recipesApi.update(recipeId, { isFavorite: newValue });
    } catch {
      // Revert on failure
      set((state) => ({
        recipes: state.recipes.map((r) =>
          r.recipeId === recipeId ? { ...r, isFavorite: !newValue } : r
        ),
      }));
    }
  },

  // ── Rate a recipe ───────────────────────────────────────────────────────────
  rateRecipe: async (recipeId, rating) => {
    // Optimistic update
    set((state) => ({
      recipes: state.recipes.map((r) =>
        r.recipeId === recipeId ? { ...r, rating } : r
      ),
    }));
    try {
      await recipesApi.update(recipeId, { rating });
    } catch {
      // Revert on failure
      const original = get().recipes.find((r) => r.recipeId === recipeId);
      if (original) {
        set((state) => ({
          recipes: state.recipes.map((r) =>
            r.recipeId === recipeId ? original : r
          ),
        }));
      }
    }
  },

  // ── Delete a recipe ─────────────────────────────────────────────────────────
  deleteRecipe: async (recipeId) => {
    const previous = get().recipes;

    // Optimistic remove
    set((state) => ({
      recipes: state.recipes.filter((r) => r.recipeId !== recipeId),
    }));

    try {
      await recipesApi.delete(recipeId);
    } catch {
      set({ recipes: previous });
      throw new Error('Failed to delete recipe');
    }
  },

  clearError: () => set({ error: null }),
}));

// ─── SELECTORS ─────────────────────────────────────────────────────────────────

export const useFavoriteRecipes = () =>
  useRecipesStore((state) => state.recipes.filter((r) => r.isFavorite));
