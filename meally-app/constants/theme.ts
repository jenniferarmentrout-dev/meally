// ─── MEALLY THEME ──────────────────────────────────────────────────────────────
// Static fallback — equals the Default theme's light palette.
// New code should use useColors() from @/hooks/use-app-theme instead.
// This constant exists so legacy code continues to work during migration.

export const Colors = {
  // Brand
  primary:        '#2C6E49',
  primaryLight:   '#4A9E6E',
  primaryDark:    '#1A4D33',
  gold:           '#E6B800',
  goldLight:      '#FFF3B0',

  // Backgrounds
  background:     '#F7FAF8',
  surface:        '#FFFFFF',
  surfaceElevated:'#FFFFFF',

  // Text
  text:           '#1A2E22',
  textSecondary:  '#5A7A65',
  textLight:      '#FFFFFF',

  // UI
  border:         '#D4E8DA',
  error:          '#D93025',
  success:        '#2C6E49',
  warning:        '#E6B800',

  // Tab bar
  tabIconDefault:  '#5A7A65',
  tabIconSelected: '#2C6E49',

  // Transparent overlays
  overlay:        'rgba(0, 0, 0, 0.4)',
  overlayLight:   'rgba(44, 110, 73, 0.08)',
};

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
};

export const Radius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   24,
  full: 999,
};

// Font family constants — referenced by Typography and any inline styles
export const Fonts = {
  display:      'PlayfairDisplay_700Bold',
  displayMed:   'PlayfairDisplay_500Medium',
  sans:         'DMSans_400Regular',
  sansMed:      'DMSans_500Medium',
  sansSemi:     'DMSans_600SemiBold',
  sansBold:     'DMSans_700Bold',
};

export const Typography = {
  // Playfair Display — used for hero titles and recipe names
  h1:        { fontSize: 28, fontFamily: Fonts.display,   letterSpacing: -0.5 },
  h2:        { fontSize: 22, fontFamily: Fonts.display,   letterSpacing: -0.3 },
  // DM Sans — used for all UI chrome
  h3:        { fontSize: 18, fontFamily: Fonts.sansBold  },
  body:      { fontSize: 16, fontFamily: Fonts.sans      },
  bodyBold:  { fontSize: 16, fontFamily: Fonts.sansSemi  },
  small:     { fontSize: 14, fontFamily: Fonts.sans      },
  smallBold: { fontSize: 14, fontFamily: Fonts.sansSemi  },
  caption:   { fontSize: 12, fontFamily: Fonts.sans      },
  captionBold:{ fontSize: 12, fontFamily: Fonts.sansSemi },
};

export const Shadows = {
  sm: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius:  2,
    elevation:     2,
  },
  md: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius:  6,
    elevation:     4,
  },
  lg: {
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius:  12,
    elevation:     8,
  },
};
