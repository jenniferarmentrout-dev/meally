import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

export type ColorMode = 'light' | 'dark' | 'system';

interface ThemeState {
  themeId:  string;
  mode:     ColorMode;

  // Actions
  setThemeId: (id: string) => void;
  setMode:    (mode: ColorMode) => void;

  // Resolved mode — computed, not stored
  getResolvedMode: () => 'light' | 'dark';
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      themeId: 'default',
      mode:    'system',

      setThemeId: (id) => set({ themeId: id }),
      setMode:    (mode) => set({ mode }),

      getResolvedMode: () => {
        const { mode } = get();
        if (mode === 'system') {
          return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
        }
        return mode;
      },
    }),
    {
      name:    'meally-theme',
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist these two — getResolvedMode is derived
      partialize: (state) => ({ themeId: state.themeId, mode: state.mode }),
    }
  )
);
