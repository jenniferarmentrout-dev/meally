// ─── MEALLY THEME SYSTEM ────────────────────────────────────────────────────────
// Each theme defines a light and dark color set.
// Components consume colors via useColors() — never import this directly.

export interface ThemeColors {
  // Brand / accent
  primary:      string;
  primaryLight: string;
  primaryDark:  string;
  gold:         string;
  goldLight:    string;

  // Surfaces
  background:      string;
  surface:         string;
  surfaceElevated: string;

  // Text
  text:          string;
  textSecondary: string;
  textLight:     string;   // always white — use on colored buttons

  // UI chrome
  border:       string;
  overlay:      string;
  overlayLight: string;

  // Semantic
  error:   string;
  success: string;
  warning: string;

  // Tab bar
  tabIconDefault:  string;
  tabIconSelected: string;
}

export interface AppTheme {
  id:      string;
  name:    string;
  preview: [string, string, string];   // three swatches shown in picker
  light:   ThemeColors;
  dark:    ThemeColors;
}

// ─── DEFAULT ────────────────────────────────────────────────────────────────────

const defaultLight: ThemeColors = {
  primary:         '#2C6E49',
  primaryLight:    '#4A9E6E',
  primaryDark:     '#1A4D33',
  gold:            '#E6B800',
  goldLight:       '#FFF3B0',
  background:      '#F7FAF8',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#D4E8DA',
  text:            '#1A2E22',
  textSecondary:   '#5A7A65',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(44,110,73,0.08)',
  error:           '#D93025',
  success:         '#2C6E49',
  warning:         '#E6B800',
  tabIconDefault:  '#5A7A65',
  tabIconSelected: '#2C6E49',
};

const defaultDark: ThemeColors = {
  primary:         '#4A9E6E',
  primaryLight:    '#62B585',
  primaryDark:     '#2C6E49',
  gold:            '#F0CA00',
  goldLight:       '#2A2400',
  background:      '#0F1A13',
  surface:         '#1A2D1E',
  surfaceElevated: '#243327',
  border:          '#2C4A35',
  text:            '#E8F2EA',
  textSecondary:   '#7BAB88',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(74,158,110,0.12)',
  error:           '#FF5A50',
  success:         '#4A9E6E',
  warning:         '#F0CA00',
  tabIconDefault:  '#7BAB88',
  tabIconSelected: '#4A9E6E',
};

// ─── MORANDI ────────────────────────────────────────────────────────────────────
// Muted, dusty tones inspired by Giorgio Morandi's still-life palette.

const morandiLight: ThemeColors = {
  primary:         '#B5867A',
  primaryLight:    '#C9A09A',
  primaryDark:     '#8D5F55',
  gold:            '#C4963C',
  goldLight:       '#FAF0DC',
  background:      '#FAF6F0',
  surface:         '#FFFCF8',
  surfaceElevated: '#FFFCF8',
  border:          '#E8DDD6',
  text:            '#2D1F1A',
  textSecondary:   '#9C7B6E',
  textLight:       '#FFFFFF',
  overlay:         'rgba(45,31,26,0.45)',
  overlayLight:    'rgba(181,134,122,0.08)',
  error:           '#C0392B',
  success:         '#7A9E7E',
  warning:         '#C4963C',
  tabIconDefault:  '#9C7B6E',
  tabIconSelected: '#B5867A',
};

const morandiDark: ThemeColors = {
  primary:         '#D4A09A',
  primaryLight:    '#E0B8B2',
  primaryDark:     '#B5867A',
  gold:            '#D4A840',
  goldLight:       '#2D220A',
  background:      '#16100D',
  surface:         '#211710',
  surfaceElevated: '#2C1E16',
  border:          '#3D2B22',
  text:            '#F5EAE3',
  textSecondary:   '#B8907E',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(212,160,154,0.10)',
  error:           '#E55A50',
  success:         '#8AB88E',
  warning:         '#D4A840',
  tabIconDefault:  '#B8907E',
  tabIconSelected: '#D4A09A',
};

// ─── COASTAL ────────────────────────────────────────────────────────────────────
// Ocean blues, sandy neutrals, seafoam accents.

const coastalLight: ThemeColors = {
  primary:         '#2B7CB8',
  primaryLight:    '#4A96D0',
  primaryDark:     '#1A5C8A',
  gold:            '#E6B800',
  goldLight:       '#FFF3B0',
  background:      '#F5F7FA',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#D0DCE8',
  text:            '#1A2B3D',
  textSecondary:   '#5E7A93',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(43,124,184,0.08)',
  error:           '#D93025',
  success:         '#2B9B7A',
  warning:         '#E6B800',
  tabIconDefault:  '#5E7A93',
  tabIconSelected: '#2B7CB8',
};

const coastalDark: ThemeColors = {
  primary:         '#5BBFB5',
  primaryLight:    '#79D0C8',
  primaryDark:     '#3D9E94',
  gold:            '#F0CA00',
  goldLight:       '#2A2800',
  background:      '#0B1929',
  surface:         '#112236',
  surfaceElevated: '#182E45',
  border:          '#1E3A54',
  text:            '#E0EEFA',
  textSecondary:   '#7AAAC8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(91,191,181,0.10)',
  error:           '#FF5A50',
  success:         '#5BBFB5',
  warning:         '#F0CA00',
  tabIconDefault:  '#7AAAC8',
  tabIconSelected: '#5BBFB5',
};

// ─── TERRACOTTA ──────────────────────────────────────────────────────────────────
// Warm earthy tones — cream, burnt sienna, espresso.

const terracottaLight: ThemeColors = {
  primary:         '#C4622D',
  primaryLight:    '#D4824D',
  primaryDark:     '#9A4418',
  gold:            '#D4A828',
  goldLight:       '#FAF0D0',
  background:      '#FBF6F0',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#ECD9C8',
  text:            '#2D1A08',
  textSecondary:   '#9A6848',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(196,98,45,0.08)',
  error:           '#D93025',
  success:         '#6A9E5A',
  warning:         '#D4A828',
  tabIconDefault:  '#9A6848',
  tabIconSelected: '#C4622D',
};

const terracottaDark: ThemeColors = {
  primary:         '#E07840',
  primaryLight:    '#EE9060',
  primaryDark:     '#C4622D',
  gold:            '#DEB830',
  goldLight:       '#2A1E00',
  background:      '#1A0E06',
  surface:         '#251608',
  surfaceElevated: '#311E0C',
  border:          '#3D2410',
  text:            '#F5E8DC',
  textSecondary:   '#C49070',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(224,120,64,0.10)',
  error:           '#E55A50',
  success:         '#7AB86A',
  warning:         '#DEB830',
  tabIconDefault:  '#C49070',
  tabIconSelected: '#E07840',
};

// ─── NORDIC ──────────────────────────────────────────────────────────────────────
// Cool, minimal — ice white, slate blue, clean charcoal darks.

const nordicLight: ThemeColors = {
  primary:         '#4A6FA5',
  primaryLight:    '#6589BC',
  primaryDark:     '#2E5080',
  gold:            '#E6B800',
  goldLight:       '#FFF3B0',
  background:      '#F4F7FA',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#D0D8E4',
  text:            '#1A2030',
  textSecondary:   '#5E6E85',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(74,111,165,0.08)',
  error:           '#D93025',
  success:         '#3A9B6A',
  warning:         '#E6B800',
  tabIconDefault:  '#5E6E85',
  tabIconSelected: '#4A6FA5',
};

const nordicDark: ThemeColors = {
  primary:         '#7AAED4',
  primaryLight:    '#96C3E0',
  primaryDark:     '#5590BC',
  gold:            '#F0CA00',
  goldLight:       '#2A2800',
  background:      '#0F1923',
  surface:         '#172130',
  surfaceElevated: '#1F2D3E',
  border:          '#263A50',
  text:            '#E4EDF8',
  textSecondary:   '#8AAAC8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(122,174,212,0.10)',
  error:           '#FF5A50',
  success:         '#5ABB8A',
  warning:         '#F0CA00',
  tabIconDefault:  '#8AAAC8',
  tabIconSelected: '#7AAED4',
};

// ─── MIDNIGHT ────────────────────────────────────────────────────────────────────
// Deep indigo and violet. A dark-first theme.

const midnightLight: ThemeColors = {
  primary:         '#7C3AED',
  primaryLight:    '#9A5CF0',
  primaryDark:     '#5B21B6',
  gold:            '#E6B800',
  goldLight:       '#FFF3B0',
  background:      '#F2F0FF',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#DDD8F8',
  text:            '#1A1035',
  textSecondary:   '#6B5EA8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(124,58,237,0.08)',
  error:           '#D93025',
  success:         '#059669',
  warning:         '#E6B800',
  tabIconDefault:  '#6B5EA8',
  tabIconSelected: '#7C3AED',
};

const midnightDark: ThemeColors = {
  primary:         '#A78BFA',
  primaryLight:    '#BBA8FC',
  primaryDark:     '#7C3AED',
  gold:            '#F0CA00',
  goldLight:       '#1A1600',
  background:      '#0A0B1A',
  surface:         '#111228',
  surfaceElevated: '#191A35',
  border:          '#252550',
  text:            '#E8E5FF',
  textSecondary:   '#9D8FD8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.70)',
  overlayLight:    'rgba(167,139,250,0.12)',
  error:           '#F87171',
  success:         '#34D399',
  warning:         '#F0CA00',
  tabIconDefault:  '#9D8FD8',
  tabIconSelected: '#A78BFA',
};

// ─── MATCHA ──────────────────────────────────────────────────────────────────────
// Japanese green tea — muted yellow-green, cream, warm white.

const matchaLight: ThemeColors = {
  primary:         '#4A7C59',
  primaryLight:    '#6A9E78',
  primaryDark:     '#2E5C3A',
  gold:            '#C8A830',
  goldLight:       '#FEFAE0',
  background:      '#F5F8F0',
  surface:         '#FDFEF9',
  surfaceElevated: '#FDFEF9',
  border:          '#D4E8C8',
  text:            '#1A2D1E',
  textSecondary:   '#5A7A60',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(74,124,89,0.08)',
  error:           '#C0392B',
  success:         '#4A7C59',
  warning:         '#C8A830',
  tabIconDefault:  '#5A7A60',
  tabIconSelected: '#4A7C59',
};

const matchaDark: ThemeColors = {
  primary:         '#7AB88A',
  primaryLight:    '#96CC9E',
  primaryDark:     '#4A7C59',
  gold:            '#D4B840',
  goldLight:       '#1E1A00',
  background:      '#0C1A0E',
  surface:         '#141F16',
  surfaceElevated: '#1A2A1E',
  border:          '#223228',
  text:            '#E5F2E8',
  textSecondary:   '#7AAE84',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(122,184,138,0.12)',
  error:           '#FF5A50',
  success:         '#7AB88A',
  warning:         '#D4B840',
  tabIconDefault:  '#7AAE84',
  tabIconSelected: '#7AB88A',
};

// ─── ROSE ─────────────────────────────────────────────────────────────────────────
// Bold blush — deep rose, warm ivory, golden accent.

const roseLight: ThemeColors = {
  primary:         '#C0566A',
  primaryLight:    '#D87888',
  primaryDark:     '#963850',
  gold:            '#C89A28',
  goldLight:       '#FFF5E0',
  background:      '#FDF5F6',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#F0D0D5',
  text:            '#2D1518',
  textSecondary:   '#9A6068',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(192,86,106,0.08)',
  error:           '#B02020',
  success:         '#4A8A6A',
  warning:         '#C89A28',
  tabIconDefault:  '#9A6068',
  tabIconSelected: '#C0566A',
};

const roseDark: ThemeColors = {
  primary:         '#E8889A',
  primaryLight:    '#F0A0AE',
  primaryDark:     '#C0566A',
  gold:            '#D8A830',
  goldLight:       '#1E1000',
  background:      '#180D0F',
  surface:         '#261418',
  surfaceElevated: '#321C20',
  border:          '#4A2028',
  text:            '#F8E8EA',
  textSecondary:   '#C08A92',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.65)',
  overlayLight:    'rgba(232,136,154,0.12)',
  error:           '#FF6B6B',
  success:         '#7AB88A',
  warning:         '#D8A830',
  tabIconDefault:  '#C08A92',
  tabIconSelected: '#E8889A',
};

// ─── ESPRESSO ────────────────────────────────────────────────────────────────────
// Coffee brown, warm amber — cosy and food-adjacent.

const espressoLight: ThemeColors = {
  primary:         '#6B3A2A',
  primaryLight:    '#8B5A44',
  primaryDark:     '#4A2518',
  gold:            '#C89A0A',
  goldLight:       '#FFF4D0',
  background:      '#FBF7F4',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#EDD8CC',
  text:            '#1E0E08',
  textSecondary:   '#8A5848',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(107,58,42,0.08)',
  error:           '#C0392B',
  success:         '#4A7A5A',
  warning:         '#C89A0A',
  tabIconDefault:  '#8A5848',
  tabIconSelected: '#6B3A2A',
};

const espressoDark: ThemeColors = {
  primary:         '#C4987A',
  primaryLight:    '#D8B090',
  primaryDark:     '#A07058',
  gold:            '#D4A820',
  goldLight:       '#201500',
  background:      '#100805',
  surface:         '#1C1008',
  surfaceElevated: '#28160C',
  border:          '#382018',
  text:            '#F5EAE0',
  textSecondary:   '#C09878',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.65)',
  overlayLight:    'rgba(196,152,122,0.12)',
  error:           '#FF6B50',
  success:         '#7AB88A',
  warning:         '#D4A820',
  tabIconDefault:  '#C09878',
  tabIconSelected: '#C4987A',
};

// ─── DINER ───────────────────────────────────────────────────────────────────────
// 1950s American diner — chrome turquoise, bold red, crisp white.

const dinerLight: ThemeColors = {
  primary:         '#1B9E9E',
  primaryLight:    '#3ABCBC',
  primaryDark:     '#0D7070',
  gold:            '#D43030',
  goldLight:       '#FFE8E8',
  background:      '#F5FAFA',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#C8E8E8',
  text:            '#0A1E1E',
  textSecondary:   '#4A7878',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(27,158,158,0.08)',
  error:           '#D43030',
  success:         '#2A9E6A',
  warning:         '#E0A030',
  tabIconDefault:  '#4A7878',
  tabIconSelected: '#1B9E9E',
};

const dinerDark: ThemeColors = {
  primary:         '#3ABEBE',
  primaryLight:    '#55D0D0',
  primaryDark:     '#1B9E9E',
  gold:            '#FF5050',
  goldLight:       '#200808',
  background:      '#050F0F',
  surface:         '#0A1818',
  surfaceElevated: '#102020',
  border:          '#162C2C',
  text:            '#E0F5F5',
  textSecondary:   '#6AACAC',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.65)',
  overlayLight:    'rgba(58,190,190,0.12)',
  error:           '#FF5050',
  success:         '#3ABEBE',
  warning:         '#F0A840',
  tabIconDefault:  '#6AACAC',
  tabIconSelected: '#3ABEBE',
};

// ─── LINEN ───────────────────────────────────────────────────────────────────────
// Quiet luxury — warm beige, camel, honey gold.

const linenLight: ThemeColors = {
  primary:         '#8A7060',
  primaryLight:    '#AA9080',
  primaryDark:     '#6A5040',
  gold:            '#C4A038',
  goldLight:       '#FFF8E0',
  background:      '#FAF7F2',
  surface:         '#FFFDF8',
  surfaceElevated: '#FFFDF8',
  border:          '#E8E0D0',
  text:            '#1E1810',
  textSecondary:   '#9A8870',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.38)',
  overlayLight:    'rgba(138,112,96,0.08)',
  error:           '#C0392B',
  success:         '#6A8A5A',
  warning:         '#C4A038',
  tabIconDefault:  '#9A8870',
  tabIconSelected: '#8A7060',
};

const linenDark: ThemeColors = {
  primary:         '#C4A890',
  primaryLight:    '#D8C0A8',
  primaryDark:     '#A88C70',
  gold:            '#D4B050',
  goldLight:       '#201A08',
  background:      '#120F0A',
  surface:         '#1C1710',
  surfaceElevated: '#261E16',
  border:          '#362A20',
  text:            '#F5EDE0',
  textSecondary:   '#C0A888',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(196,168,144,0.10)',
  error:           '#E06050',
  success:         '#8AB87A',
  warning:         '#D4B050',
  tabIconDefault:  '#C0A888',
  tabIconSelected: '#C4A890',
};

// ─── SAKURA ──────────────────────────────────────────────────────────────────────
// Japanese cherry blossom — delicate pale pink, soft white, hint of green.

const sakuraLight: ThemeColors = {
  primary:         '#D4788A',
  primaryLight:    '#E8A0AE',
  primaryDark:     '#B05868',
  gold:            '#C8A030',
  goldLight:       '#FFF5E8',
  background:      '#FEF7F8',
  surface:         '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  border:          '#F5D8DE',
  text:            '#2A1018',
  textSecondary:   '#A07888',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.38)',
  overlayLight:    'rgba(212,120,138,0.08)',
  error:           '#C0392B',
  success:         '#6A9E7A',
  warning:         '#C8A030',
  tabIconDefault:  '#A07888',
  tabIconSelected: '#D4788A',
};

const sakuraDark: ThemeColors = {
  primary:         '#E8A0B0',
  primaryLight:    '#F0B8C4',
  primaryDark:     '#D4788A',
  gold:            '#D4B040',
  goldLight:       '#221808',
  background:      '#160C0E',
  surface:         '#201018',
  surfaceElevated: '#2A1620',
  border:          '#3C2028',
  text:            '#F8ECF0',
  textSecondary:   '#C898A8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(232,160,176,0.10)',
  error:           '#FF6B70',
  success:         '#7AB88A',
  warning:         '#D4B040',
  tabIconDefault:  '#C898A8',
  tabIconSelected: '#E8A0B0',
};

// ─── JAPANDI ─────────────────────────────────────────────────────────────────────
// Warm Japanese-Scandinavian fusion — organic off-whites, moss green, warm charcoal.

const japandiLight: ThemeColors = {
  primary:         '#5C7060',
  primaryLight:    '#7A9080',
  primaryDark:     '#3C5040',
  gold:            '#C09040',
  goldLight:       '#FFF4DC',
  background:      '#F8F5F0',
  surface:         '#FDFBF7',
  surfaceElevated: '#FDFBF7',
  border:          '#E0D8CC',
  text:            '#1C1A16',
  textSecondary:   '#7A7068',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.38)',
  overlayLight:    'rgba(92,112,96,0.08)',
  error:           '#B03020',
  success:         '#5C7060',
  warning:         '#C09040',
  tabIconDefault:  '#7A7068',
  tabIconSelected: '#5C7060',
};

const japandiDark: ThemeColors = {
  primary:         '#8AAE90',
  primaryLight:    '#A0C4A8',
  primaryDark:     '#5C7060',
  gold:            '#CCA050',
  goldLight:       '#201800',
  background:      '#100E08',
  surface:         '#181610',
  surfaceElevated: '#221E16',
  border:          '#302C20',
  text:            '#F0EDE5',
  textSecondary:   '#A09880',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(138,174,144,0.10)',
  error:           '#E05040',
  success:         '#8AAE90',
  warning:         '#CCA050',
  tabIconDefault:  '#A09880',
  tabIconSelected: '#8AAE90',
};

// ─── ART DECO ────────────────────────────────────────────────────────────────────
// Glamour and geometry — deep navy, ivory cream, rich gold.

const artDecoLight: ThemeColors = {
  primary:         '#1A3A5C',
  primaryLight:    '#2A5A8A',
  primaryDark:     '#0E2238',
  gold:            '#C8A020',
  goldLight:       '#FFF8D0',
  background:      '#F8F5E8',
  surface:         '#FFFEF5',
  surfaceElevated: '#FFFEF5',
  border:          '#DDD8B8',
  text:            '#0E1820',
  textSecondary:   '#5A6070',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.45)',
  overlayLight:    'rgba(26,58,92,0.08)',
  error:           '#C0392B',
  success:         '#2A6A4A',
  warning:         '#C8A020',
  tabIconDefault:  '#5A6070',
  tabIconSelected: '#1A3A5C',
};

const artDecoDark: ThemeColors = {
  primary:         '#3A6FA8',
  primaryLight:    '#5A90CC',
  primaryDark:     '#1A4A7A',
  gold:            '#D8B830',
  goldLight:       '#181200',
  background:      '#060810',
  surface:         '#0C1020',
  surfaceElevated: '#121828',
  border:          '#1C2840',
  text:            '#F0ECD8',
  textSecondary:   '#9090A0',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.70)',
  overlayLight:    'rgba(58,112,168,0.12)',
  error:           '#E05050',
  success:         '#40AA70',
  warning:         '#D8B830',
  tabIconDefault:  '#9090A0',
  tabIconSelected: '#D8B830',
};

// ─── MID CENTURY ─────────────────────────────────────────────────────────────────
// Mad Men era — petrol teal, deep red accent, walnut brown, warm cream.

const midCenturyLight: ThemeColors = {
  primary:         '#1A5C7A',
  primaryLight:    '#2A7A9E',
  primaryDark:     '#0E3C52',
  gold:            '#A83020',
  goldLight:       '#FFE8E0',
  background:      '#F8F4EE',
  surface:         '#FFFDF8',
  surfaceElevated: '#FFFDF8',
  border:          '#E0D0B8',
  text:            '#1C1008',
  textSecondary:   '#6A5040',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(26,92,122,0.08)',
  error:           '#C0392B',
  success:         '#2A7A4A',
  warning:         '#C89020',
  tabIconDefault:  '#6A5040',
  tabIconSelected: '#1A5C7A',
};

const midCenturyDark: ThemeColors = {
  primary:         '#4A9CC0',
  primaryLight:    '#6AB8D8',
  primaryDark:     '#2A7A9E',
  gold:            '#D04030',
  goldLight:       '#1E0808',
  background:      '#080C12',
  surface:         '#0E1622',
  surfaceElevated: '#162030',
  border:          '#1E2E3C',
  text:            '#E8EEF4',
  textSecondary:   '#8098A8',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.65)',
  overlayLight:    'rgba(74,156,192,0.12)',
  error:           '#E05050',
  success:         '#4AAA70',
  warning:         '#CCA030',
  tabIconDefault:  '#8098A8',
  tabIconSelected: '#4A9CC0',
};

// ─── HARVEST ─────────────────────────────────────────────────────────────────────
// 1970s kitchen nostalgia — avocado green, harvest gold, burnt orange.

const harvestLight: ThemeColors = {
  primary:         '#7A8B35',
  primaryLight:    '#9AAB50',
  primaryDark:     '#586820',
  gold:            '#D4A020',
  goldLight:       '#FFF8D0',
  background:      '#FAF6EC',
  surface:         '#FFFEF5',
  surfaceElevated: '#FFFEF5',
  border:          '#E0D4B0',
  text:            '#1A1408',
  textSecondary:   '#7A6840',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.40)',
  overlayLight:    'rgba(122,139,53,0.08)',
  error:           '#C85520',
  success:         '#4A8A5A',
  warning:         '#D4A020',
  tabIconDefault:  '#7A6840',
  tabIconSelected: '#7A8B35',
};

const harvestDark: ThemeColors = {
  primary:         '#A8C050',
  primaryLight:    '#C0D870',
  primaryDark:     '#7A8B35',
  gold:            '#E0B030',
  goldLight:       '#1E1600',
  background:      '#0A0E08',
  surface:         '#121608',
  surfaceElevated: '#1A1E0C',
  border:          '#282C14',
  text:            '#EEF0E0',
  textSecondary:   '#A0A870',
  textLight:       '#FFFFFF',
  overlay:         'rgba(0,0,0,0.60)',
  overlayLight:    'rgba(168,192,80,0.10)',
  error:           '#E07030',
  success:         '#A8C050',
  warning:         '#E0B030',
  tabIconDefault:  '#A0A870',
  tabIconSelected: '#A8C050',
};

// ─── THEME REGISTRY ──────────────────────────────────────────────────────────────

export const THEMES: AppTheme[] = [
  {
    id:      'default',
    name:    'Default',
    preview: ['#2C6E49', '#F7FAF8', '#D4E8DA'],
    light:   defaultLight,
    dark:    defaultDark,
  },
  {
    id:      'morandi',
    name:    'Morandi',
    preview: ['#B5867A', '#FAF6F0', '#E8DDD6'],
    light:   morandiLight,
    dark:    morandiDark,
  },
  {
    id:      'coastal',
    name:    'Coastal',
    preview: ['#2B7CB8', '#F5F7FA', '#5BBFB5'],
    light:   coastalLight,
    dark:    coastalDark,
  },
  {
    id:      'terracotta',
    name:    'Terracotta',
    preview: ['#C4622D', '#FBF6F0', '#ECD9C8'],
    light:   terracottaLight,
    dark:    terracottaDark,
  },
  {
    id:      'nordic',
    name:    'Nordic',
    preview: ['#4A6FA5', '#F4F7FA', '#D0D8E4'],
    light:   nordicLight,
    dark:    nordicDark,
  },
  {
    id:      'midnight',
    name:    'Midnight',
    preview: ['#7C3AED', '#F2F0FF', '#A78BFA'],
    light:   midnightLight,
    dark:    midnightDark,
  },
  {
    id:      'matcha',
    name:    'Matcha',
    preview: ['#4A7C59', '#F5F8F0', '#D4E8C8'],
    light:   matchaLight,
    dark:    matchaDark,
  },
  {
    id:      'rose',
    name:    'Rose',
    preview: ['#C0566A', '#FDF5F6', '#F0D0D5'],
    light:   roseLight,
    dark:    roseDark,
  },
  {
    id:      'espresso',
    name:    'Espresso',
    preview: ['#6B3A2A', '#FBF7F4', '#EDD8CC'],
    light:   espressoLight,
    dark:    espressoDark,
  },
  {
    id:      'diner',
    name:    'Diner',
    preview: ['#1B9E9E', '#FFFFFF', '#D43030'],
    light:   dinerLight,
    dark:    dinerDark,
  },
  {
    id:      'linen',
    name:    'Linen',
    preview: ['#8A7060', '#FAF7F2', '#E8E0D0'],
    light:   linenLight,
    dark:    linenDark,
  },
  {
    id:      'sakura',
    name:    'Sakura',
    preview: ['#D4788A', '#FEF7F8', '#F5D8DE'],
    light:   sakuraLight,
    dark:    sakuraDark,
  },
  {
    id:      'japandi',
    name:    'Japandi',
    preview: ['#5C7060', '#F8F5F0', '#E0D8CC'],
    light:   japandiLight,
    dark:    japandiDark,
  },
  {
    id:      'artdeco',
    name:    'Art Deco',
    preview: ['#1A3A5C', '#F8F5E8', '#C8A020'],
    light:   artDecoLight,
    dark:    artDecoDark,
  },
  {
    id:      'midcentury',
    name:    'Mid Century',
    preview: ['#1A5C7A', '#F8F4EE', '#A83020'],
    light:   midCenturyLight,
    dark:    midCenturyDark,
  },
  {
    id:      'harvest',
    name:    'Harvest',
    preview: ['#7A8B35', '#FAF6EC', '#D4A020'],
    light:   harvestLight,
    dark:    harvestDark,
  },
];

export const DEFAULT_THEME = THEMES[0];

export function getTheme(id: string): AppTheme {
  return THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
}
