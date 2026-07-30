/**
 * EchoVault Design Tokens — matches web app palette
 */
export const Colors = {
  background:   '#0d0d0d',
  surface:      '#1a1714',
  surface2:     '#252118',
  accentGold:   '#c9a84c',
  accentAmber:  '#e8a630',
  accentWarm:   '#d4956a',
  textPrimary:  '#f5f0eb',
  textMuted:    '#8c7f72',
  border:       '#2e2820',
  borderWarm:   '#3d3428',
  error:        '#e85030',
  success:      '#4caf72',
} as const;

export const Fonts = {
  serif:      'Georgia',
  sansSerif:  'System',
} as const;

export const Radius = {
  sm:   8,
  md:   12,
  lg:   16,
  xl:   20,
  full: 9999,
} as const;

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
} as const;
