export const motion = {
  press: 120,
  quick: 160,
  normal: 220,
  sheet: 300,
  pressScale: 0.98,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const hitTargets = {
  iosMin: 44,
  androidMin: 48,
} as const;

export const DOCK_CLEARANCE_HEIGHT = 96;

export function getDockClearance(bottomInset: number = 0): number {
  return Math.max(bottomInset, 8) + DOCK_CLEARANCE_HEIGHT;
}
