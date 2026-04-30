/**
 * useColors() — the single source of truth for colors in every component.
 *
 * Resolves the active theme + mode and returns the matching ThemeColors object.
 * Components should import this hook instead of the static Colors constant.
 *
 * Usage:
 *   const colors = useColors();
 *   const styles = useMemo(() => createStyles(colors), [colors]);
 */

import { useColorScheme } from 'react-native';
import { useThemeStore } from '@/store/themeStore';
import { getTheme, ThemeColors } from '@/constants/themes';

export function useColors(): ThemeColors {
  const { themeId, mode } = useThemeStore();
  const systemScheme      = useColorScheme();   // 'light' | 'dark' | null

  const resolvedMode: 'light' | 'dark' =
    mode === 'system'
      ? (systemScheme === 'dark' ? 'dark' : 'light')
      : mode;

  const theme = getTheme(themeId);
  return resolvedMode === 'dark' ? theme.dark : theme.light;
}

// Re-export the type so screens can import it from here
export type { ThemeColors };
