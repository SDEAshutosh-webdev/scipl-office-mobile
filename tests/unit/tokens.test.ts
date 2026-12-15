import {
  vibrantPalette,
  lightColors,
  darkColors,
  getAccessibleContrastText,
} from '@/design-system/tokens/colors';
import { spacing } from '@/design-system/tokens/spacing';
import { radius } from '@/design-system/tokens/radius';

describe('Design System Tokens & Palettes (UX V3.0 — Vibrant Productivity)', () => {
  test('Vibrant Productivity palette matches confirmed specification', () => {
    expect(vibrantPalette.bgLight).toBe('#F6F7FB');
    expect(vibrantPalette.surfaceLight).toBe('#FFFFFF');
    expect(vibrantPalette.surfaceSecondaryLight).toBe('#F0F2F7');
    expect(vibrantPalette.inkLight).toBe('#192138');
    expect(vibrantPalette.textSecondaryLight).toBe('#656B80');
    expect(vibrantPalette.borderLight).toBe('#E0E3EC');

    expect(vibrantPalette.electricBlue).toBe('#3454D1');
    expect(vibrantPalette.softCoral).toBe('#FFB7A5');
    expect(vibrantPalette.freshLime).toBe('#D6EF9D');
    expect(vibrantPalette.lavender).toBe('#DCD4FF');
    expect(vibrantPalette.warmYellow).toBe('#FFD983');
    expect(vibrantPalette.aqua).toBe('#BCE6E3');
  });

  test('Light theme tokens use Vibrant Productivity colors', () => {
    expect(lightColors.background).toBe('#F6F7FB');
    expect(lightColors.surface).toBe('#FFFFFF');
    expect(lightColors.text).toBe('#192138');
    expect(lightColors.primary).toBe('#3454D1');
    expect(lightColors.onPrimary).toBe('#FFFFFF');
    expect(lightColors.border).toBe('#E0E3EC');
    expect(lightColors.onExpressiveCoral).toBe('#713B2D');
    expect(lightColors.onExpressiveLime).toBe('#26381B');
    expect(lightColors.onExpressiveLavender).toBe('#453B75');
    expect(lightColors.onExpressiveYellow).toBe('#563C10');
    expect(lightColors.onExpressiveAqua).toBe('#225953');
  });

  test('Dark theme tokens provide deep neutral surfaces and high-contrast expressive colors', () => {
    expect(darkColors.background).toBe('#0F1219');
    expect(darkColors.surface).toBe('#171B26');
    expect(darkColors.text).toBe('#F2F4FA');
    expect(darkColors.primary).toBe('#3E5CE6');
    expect(darkColors.onPrimary).toBe('#FFFFFF');
  });

  test('Accessible contrast helper chooses dark ink on light status colors', () => {
    expect(getAccessibleContrastText('#FFD983')).toBe('#192138');
    expect(getAccessibleContrastText('#3454D1')).toBe('#FFFFFF');
  });

  test('Spacing scale is monotonic and consistent', () => {
    expect(spacing.none).toBe(0);
    expect(spacing.xs).toBeLessThan(spacing.sm);
    expect(spacing.sm).toBeLessThan(spacing.md);
    expect(spacing.md).toBeLessThan(spacing.lg);
    expect(spacing.lg).toBeLessThan(spacing.xl);
    expect(spacing.xl).toBeLessThan(spacing.xxl);
  });

  test('Radius defines standard 4px-scale nested curves and full pill', () => {
    expect(radius.xs).toBe(4);
    expect(radius.sm).toBe(6);
    expect(radius.md).toBe(8);
    expect(radius.lg).toBe(12);
    expect(radius.card).toBe(12);
    expect(radius.hero).toBe(16);
    expect(radius.sheet).toBe(20);
    expect(radius.full).toBe(9999);
  });
});
