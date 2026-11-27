import { palette, lightColors, darkColors } from '@/design-system/tokens/colors';
import { spacing } from '@/design-system/tokens/spacing';
import { radius } from '@/design-system/tokens/radius';

describe('Design System Tokens & Palettes', () => {
  test('V51 base palette matches confirmed specification', () => {
    expect(palette.bgLight).toBe('#FBFAF7');
    expect(palette.inkLight).toBe('#22231F');
    expect(palette.mutedLight).toBe('#696B65');
    expect(palette.lineLight).toBe('#E8E6DF');
    expect(palette.green).toBe('#24674C');
    expect(palette.red).toBe('#A74432');
    expect(palette.blue).toBe('#254E73');
  });

  test('Light theme tokens use expected palette colors', () => {
    expect(lightColors.background).toBe('#FBFAF7');
    expect(lightColors.text).toBe('#22231F');
    expect(lightColors.primary).toBe('#24674C');
    expect(lightColors.border).toBe('#E8E6DF');
  });

  test('Dark theme tokens provide sufficient contrast', () => {
    expect(darkColors.background).toBe('#161A17');
    expect(darkColors.text).toBe('#F1F2EF');
    expect(darkColors.primary).toBe('#7CC39A');
  });

  test('Spacing scale is monotonic and consistent', () => {
    expect(spacing.none).toBe(0);
    expect(spacing.xs).toBeLessThan(spacing.sm);
    expect(spacing.sm).toBeLessThan(spacing.md);
    expect(spacing.md).toBeLessThan(spacing.lg);
    expect(spacing.lg).toBeLessThan(spacing.xl);
    expect(spacing.xl).toBeLessThan(spacing.xxl);
  });

  test('Radius defines standard curves and full pill', () => {
    expect(radius.sm).toBe(8);
    expect(radius.md).toBe(11);
    expect(radius.lg).toBe(13);
    expect(radius.full).toBe(9999);
  });
});
