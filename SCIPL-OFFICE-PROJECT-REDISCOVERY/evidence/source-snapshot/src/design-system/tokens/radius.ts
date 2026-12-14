export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 11,
  lg: 13,
  xl: 17,
  card: 18,
  hero: 22,
  sheet: 24,
  full: 9999,
} as const;

export type Radius = keyof typeof radius;
