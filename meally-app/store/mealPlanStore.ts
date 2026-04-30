import { create } from 'zustand';
import { useMemo } from 'react';
import { MealPlan, GenerateMealPlanRequest, DayOfWeek, MealSlot } from '../types';
import { mealPlansApi } from '../services/api';
import { scheduleMealReminder } from '../utils/notifications';

// ─── STATE SHAPE ───────────────────────────────────────────────────────────────

interface MealPlanState {
  mealPlan:     MealPlan | null;
  isLoading:    boolean;
  isGenerating: boolean;
  error:        string | null;

  fetchMealPlan:  () => Promise<void>;
  generatePlan:   (options?: GenerateMealPlanRequest) => Promise<void>;
  regenerateDay:  (day: DayOfWeek, slot: MealSlot) => Promise<void>;
  clearError:     () => void;
}

// ─── STORE ─────────────────────────────────────────────────────────────────────

export const useMealPlanStore = create<MealPlanState>((set) => ({
  mealPlan:     null,
  isLoading:    false,
  isGenerating: false,
  error:        null,

  fetchMealPlan: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await mealPlansApi.getCurrent();
      if (error) throw new Error(error);
      set({ mealPlan: data });
    } catch (err: any) {
      set({ error: err.message || 'Failed to load meal plan' });
    } finally {
      set({ isLoading: false });
    }
  },

  generatePlan: async (options) => {
    set({ isGenerating: true, error: null });
    try {
      const { data, error } = await mealPlansApi.generate(options);
      if (error) throw new Error(error);
      set({ mealPlan: data });
      // Schedule a daily 5pm reminder now that the plan exists
      scheduleMealReminder(17, 0).catch(() => {});
    } catch (err: any) {
      set({ error: err.message || 'Failed to generate meal plan' });
      throw err;
    } finally {
      set({ isGenerating: false });
    }
  },

  regenerateDay: async (day, slot) => {
    set({ isGenerating: true, error: null });
    try {
      const { data, error } = await mealPlansApi.regenerateDay(day, slot);
      if (error) throw new Error(error);

      // Patch just that slot within the day
      set((state) => {
        if (!state.mealPlan) return {};
        const existingDay = state.mealPlan[day] ?? {};
        return {
          mealPlan: {
            ...state.mealPlan,
            [day]: { ...existingDay, [slot]: data?.meal ?? '' },
          },
        };
      });
    } catch (err: any) {
      set({ error: err.message || 'Failed to regenerate day' });
      throw err;
    } finally {
      set({ isGenerating: false });
    }
  },

  clearError: () => set({ error: null }),
}));

// ─── SELECTORS ─────────────────────────────────────────────────────────────────

const DAYS: DayOfWeek[] = [
  'sunday', 'monday', 'tuesday', 'wednesday',
  'thursday', 'friday', 'saturday',
];

// Returns today's most relevant meal based on time of day.
// Morning (before noon)  → breakfast
// Afternoon (noon–5pm)   → lunch
// Evening (after 5pm)    → dinner
// Falls back through the slots in order if the preferred one isn't planned.
//
// Uses useMemo so the returned object is stable when mealPlan hasn't changed,
// avoiding the useSyncExternalStore "inconsistent snapshot" infinite-render loop.
export const useTodaysMeal = () => {
  const mealPlan = useMealPlanStore((s) => s.mealPlan);

  return useMemo(() => {
    if (!mealPlan) return null;

    const today    = DAYS[new Date().getDay()] as DayOfWeek;
    const dayMeals = mealPlan[today];
    if (!dayMeals) return null;

    const hour = new Date().getHours();
    const preferredOrder: MealSlot[] =
      hour < 12 ? ['breakfast', 'lunch', 'dinner'] :
      hour < 17 ? ['lunch', 'dinner', 'breakfast'] :
                  ['dinner', 'lunch', 'breakfast'];

    for (const slot of preferredOrder) {
      if (dayMeals[slot]) return { slot, meal: dayMeals[slot]! };
    }
    return null;
  }, [mealPlan]);
};

// Returns all of today's planned meals as an array of {slot, meal} pairs.
//
// Same useMemo pattern — returning a new array from a Zustand selector on every
// call would cause useSyncExternalStore to see a perpetually-inconsistent snapshot.
export const useTodaysAllMeals = () => {
  const mealPlan = useMealPlanStore((s) => s.mealPlan);

  return useMemo(() => {
    if (!mealPlan) return [];

    const today    = DAYS[new Date().getDay()] as DayOfWeek;
    const dayMeals = mealPlan[today];
    if (!dayMeals) return [];

    const order: MealSlot[] = ['breakfast', 'lunch', 'dinner'];
    return order
      .filter(slot => dayMeals[slot])
      .map(slot => ({ slot, meal: dayMeals[slot]! }));
  }, [mealPlan]);
};
