/**
 * Simplified theme color hook — Meally uses a single (light) theme.
 * Falls back to the provided `light` prop first, then the named color
 * from the app's flat Colors object.
 */

import { Colors } from '@/constants/theme';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors
) {
  const colorFromProps = props['light'];
  if (colorFromProps) {
    return colorFromProps;
  }
  return Colors[colorName];
}
