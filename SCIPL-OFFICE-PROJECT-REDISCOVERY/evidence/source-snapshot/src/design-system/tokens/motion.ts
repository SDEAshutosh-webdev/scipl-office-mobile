export const motion = {
  press: 100,
  quick: 150,
  normal: 220,
  sheet: 280,
} as const;

export const hitTargets = {
  iosMin: 44,
  androidMin: 48,
} as const;

export const DOCK_CLEARANCE_HEIGHT = 96;

export function getDockClearance(bottomInset: number = 0): number {
  return Math.max(bottomInset, 8) + DOCK_CLEARANCE_HEIGHT;
}
