/**
 * UX V3.0 — Vibrant Productivity Color System
 * Intentional, accessible colour tokens for light and dark themes.
 */

export const vibrantPalette = {
  // Neutrals — Light
  bgLight: '#F6F7FB',
  surfaceLight: '#FFFFFF',
  surfaceSecondaryLight: '#F0F2F7',
  inkLight: '#192138',
  textSecondaryLight: '#656B80',
  textMutedLight: '#5D647A',
  borderLight: '#E0E3EC',
  borderSubtleLight: '#EBEEF5',

  // Neutrals — Dark
  bgDark: '#0F1219',
  surfaceDark: '#171B26',
  surfaceSecondaryDark: '#202636',
  surfaceElevatedDark: '#252C3E',
  inkDark: '#F2F4FA',
  textSecondaryDark: '#A7AEC2',
  textMutedDark: '#8E96AE',
  borderDark: '#2A3145',
  borderSubtleDark: '#222838',

  // Expressive Colours (Light)
  electricBlue: '#3454D1',
  electricBlueDark: '#243FA8',
  electricBlueSoft: '#E8EDFC',
  onElectricBlue: '#FFFFFF',

  softCoral: '#FFB7A5',
  onSoftCoral: '#713B2D',

  freshLime: '#D6EF9D',
  onFreshLime: '#26381B',

  lavender: '#DCD4FF',
  onLavender: '#453B75',

  warmYellow: '#FFD983',
  onWarmYellow: '#563C10',

  aqua: '#BCE6E3',
  onAqua: '#225953',

  // Expressive Colours (Dark-adjusted for >= 4.5:1 contrast)
  electricBlueDarkMode: '#3E5CE6',
  electricBlueSoftDark: '#1D274A',
  softCoralDarkBg: '#3D2420',
  softCoralDarkFg: '#FFC4B5',
  freshLimeDarkBg: '#1F2E18',
  freshLimeDarkFg: '#D6EF9D',
  lavenderDarkBg: '#282342',
  lavenderDarkFg: '#DCD4FF',
  warmYellowDarkBg: '#362912',
  warmYellowDarkFg: '#FFD983',
  aquaDarkBg: '#152E2C',
  aquaDarkFg: '#BCE6E3',

  // Semantic Status
  successLight: '#1D7A46',
  successSoftLight: '#E4F6EC',
  warningLight: '#9A5B00',
  warningSoftLight: '#FFF3D6',
  dangerLight: '#C92A2A',
  dangerSoftLight: '#FDE8E8',

  successDark: '#5ED490',
  successSoftDark: '#172E22',
  warningDark: '#FFD983',
  warningSoftDark: '#362912',
  dangerDark: '#FF7B7B',
  dangerSoftDark: '#3B1B1E',

  white: '#FFFFFF',
} as const;

/**
 * Legacy aliases kept for compatibility with existing test imports;
 * values are mapped to the Vibrant Productivity system.
 */
export const palette = vibrantPalette;
export const claudePalette = vibrantPalette;

export interface ColorTheme {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderSubtle: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  onPrimary: string;
  onPrimarySoft: string;
  accent: string;
  accentDark: string;
  accentLight: string;
  accentBorder: string;
  navy: string;
  onNavy: string;
  badgeSuccess: string;
  success: string;
  successLight: string;
  danger: string;
  dangerLight: string;
  warning: string;
  warningLight: string;
  info: string;
  infoLight: string;
  cardBg: string;
  cardTrack: string;
  // Expressive Vibrant Productivity tokens
  expressiveBlue: string;
  onExpressiveBlue: string;
  expressiveBlueSoft: string;
  expressiveCoral: string;
  onExpressiveCoral: string;
  expressiveLime: string;
  onExpressiveLime: string;
  expressiveLavender: string;
  onExpressiveLavender: string;
  expressiveYellow: string;
  onExpressiveYellow: string;
  expressiveAqua: string;
  onExpressiveAqua: string;
}

export const lightColors: ColorTheme = {
  background: vibrantPalette.bgLight,
  surface: vibrantPalette.surfaceLight,
  surfaceElevated: vibrantPalette.surfaceLight,
  surfaceMuted: vibrantPalette.surfaceSecondaryLight,
  surfaceSubtle: vibrantPalette.surfaceSecondaryLight,
  text: vibrantPalette.inkLight,
  textSecondary: vibrantPalette.textSecondaryLight,
  textMuted: vibrantPalette.textMutedLight,
  border: vibrantPalette.borderLight,
  borderSubtle: vibrantPalette.borderSubtleLight,
  primary: vibrantPalette.electricBlue,
  primaryDark: vibrantPalette.electricBlueDark,
  primaryLight: vibrantPalette.electricBlueSoft,
  onPrimary: vibrantPalette.onElectricBlue,
  onPrimarySoft: vibrantPalette.electricBlue,
  accent: vibrantPalette.electricBlue,
  accentDark: vibrantPalette.electricBlueDark,
  accentLight: vibrantPalette.electricBlueSoft,
  accentBorder: '#C3D0F7',
  navy: vibrantPalette.inkLight,
  onNavy: vibrantPalette.white,
  badgeSuccess: vibrantPalette.successLight,
  success: vibrantPalette.successLight,
  successLight: vibrantPalette.successSoftLight,
  danger: vibrantPalette.dangerLight,
  dangerLight: vibrantPalette.dangerSoftLight,
  warning: vibrantPalette.warningLight,
  warningLight: vibrantPalette.warningSoftLight,
  info: vibrantPalette.electricBlue,
  infoLight: vibrantPalette.electricBlueSoft,
  cardBg: vibrantPalette.surfaceLight,
  cardTrack: vibrantPalette.surfaceSecondaryLight,
  expressiveBlue: vibrantPalette.electricBlue,
  onExpressiveBlue: vibrantPalette.onElectricBlue,
  expressiveBlueSoft: vibrantPalette.electricBlueSoft,
  expressiveCoral: vibrantPalette.softCoral,
  onExpressiveCoral: vibrantPalette.onSoftCoral,
  expressiveLime: vibrantPalette.freshLime,
  onExpressiveLime: vibrantPalette.onFreshLime,
  expressiveLavender: vibrantPalette.lavender,
  onExpressiveLavender: vibrantPalette.onLavender,
  expressiveYellow: vibrantPalette.warmYellow,
  onExpressiveYellow: vibrantPalette.onWarmYellow,
  expressiveAqua: vibrantPalette.aqua,
  onExpressiveAqua: vibrantPalette.onAqua,
};

export const darkColors: ColorTheme = {
  background: vibrantPalette.bgDark,
  surface: vibrantPalette.surfaceDark,
  surfaceElevated: vibrantPalette.surfaceElevatedDark,
  surfaceMuted: vibrantPalette.surfaceSecondaryDark,
  surfaceSubtle: vibrantPalette.surfaceSecondaryDark,
  text: vibrantPalette.inkDark,
  textSecondary: vibrantPalette.textSecondaryDark,
  textMuted: vibrantPalette.textMutedDark,
  border: vibrantPalette.borderDark,
  borderSubtle: vibrantPalette.borderSubtleDark,
  primary: vibrantPalette.electricBlueDarkMode,
  primaryDark: vibrantPalette.electricBlue,
  primaryLight: vibrantPalette.electricBlueSoftDark,
  onPrimary: vibrantPalette.white,
  onPrimarySoft: '#9EB4FF',
  accent: vibrantPalette.electricBlueDarkMode,
  accentDark: '#9EB4FF',
  accentLight: vibrantPalette.electricBlueSoftDark,
  accentBorder: '#2D3E78',
  navy: '#0B0E14',
  onNavy: vibrantPalette.inkDark,
  badgeSuccess: vibrantPalette.successDark,
  success: vibrantPalette.successDark,
  successLight: vibrantPalette.successSoftDark,
  danger: vibrantPalette.dangerDark,
  dangerLight: vibrantPalette.dangerSoftDark,
  warning: vibrantPalette.warningDark,
  warningLight: vibrantPalette.warningSoftDark,
  info: '#7C9BFF',
  infoLight: vibrantPalette.electricBlueSoftDark,
  cardBg: vibrantPalette.surfaceDark,
  cardTrack: vibrantPalette.surfaceSecondaryDark,
  expressiveBlue: vibrantPalette.electricBlueDarkMode,
  onExpressiveBlue: vibrantPalette.white,
  expressiveBlueSoft: vibrantPalette.electricBlueSoftDark,
  expressiveCoral: vibrantPalette.softCoralDarkBg,
  onExpressiveCoral: vibrantPalette.softCoralDarkFg,
  expressiveLime: vibrantPalette.freshLimeDarkBg,
  onExpressiveLime: vibrantPalette.freshLimeDarkFg,
  expressiveLavender: vibrantPalette.lavenderDarkBg,
  onExpressiveLavender: vibrantPalette.lavenderDarkFg,
  expressiveYellow: vibrantPalette.warmYellowDarkBg,
  onExpressiveYellow: vibrantPalette.warmYellowDarkFg,
  expressiveAqua: vibrantPalette.aquaDarkBg,
  onExpressiveAqua: vibrantPalette.aquaDarkFg,
};

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns an accessible foreground color (#192138, #000000, or #FFFFFF) for any backend-supplied hex background
 * by comparing actual WCAG 2.1 contrast ratios.
 */
export function getAccessibleContrastText(bgHex?: string | null): string {
  if (!bgHex || typeof bgHex !== 'string') {
    return '#FFFFFF';
  }
  let clean = bgHex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    clean = clean
      .split('')
      .map((ch) => `${ch}${ch}`)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return '#FFFFFF';
  }
  const normalized = `#${clean}`;
  const darkInkContrast = contrastRatio(normalized, vibrantPalette.inkLight);
  const blackContrast = contrastRatio(normalized, '#000000');
  const whiteContrast = contrastRatio(normalized, '#FFFFFF');

  if (whiteContrast >= darkInkContrast && whiteContrast >= blackContrast) {
    return '#FFFFFF';
  }
  if (darkInkContrast >= 4.5 || darkInkContrast >= blackContrast) {
    return vibrantPalette.inkLight;
  }
  return '#000000';
}
