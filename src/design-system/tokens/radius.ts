export const radius = {
  none: 0,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  card: 12,
  hero: 16,
  sheet: 20,
  full: 9999,
} as const;

export type Radius = keyof typeof radius;
