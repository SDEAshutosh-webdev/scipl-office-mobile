export const palette = {
  // V51 base confirmed palette
  bgLight: '#FBFAF7',
  surfaceLight: '#FFFFFF',
  inkLight: '#22231F',
  mutedLight: '#696B65',
  lineLight: '#E8E6DF',
  green: '#24674C',
  greenDark: '#1E593D',
  greenLight: '#E8ECE3',
  greenLighter: '#F1F5EE',
  red: '#A74432',
  redLight: '#FBEBE8',
  blue: '#254E73',
  blueLight: '#EAF0F6',
  amber: '#986422',
  amberLight: '#FDF4E7',
  white: '#FFFFFF',

  // Dark palette
  bgDark: '#161A17',
  surfaceDark: '#222722',
  inkDark: '#F1F2EF',
  mutedDark: '#B6BDB5',
  lineDark: '#3B443D',
  greenAccentDark: '#7CC39A',
  redDark: '#FF9C92',
  blueDark: '#A0C9F5',
  amberDark: '#F1BF75',
} as const;

/**
 * Approved Claude Executive Design System palette (Phase 6).
 * Kept alongside V51 base palette for backward compatibility.
 */
export const claudePalette = {
  canvasLight: '#F4F6F9',
  surfaceLight: '#FFFFFF',
  surfaceMutedLight: '#EEF0F4',
  surfaceSubtleLight: '#F7F8FA',
  navy: '#0F1B33',
  inkLight: '#14181F',
  textSecondaryLight: '#3A404C',
  textMutedLight: '#5B6270',
  borderLight: '#ECEEF2',
  borderStrongLight: '#DDE2EA',
  indigo: '#5B5BD6',
  indigoDark: '#3F3FB8',
  indigoDeep: '#3730A3',
  indigoSoft: '#F5F6FF',
  indigoTint: '#EEF0FF',
  indigoBorder: '#C7CBFF',
  emeraldBadge: '#25D366',
  success: '#22A55B',
  successInk: '#15703F',
  successTint: '#E3F5EA',
  warning: '#E8833A',
  warningInk: '#9A3412',
  warningTint: '#FCEBDD',
  danger: '#D92D20',
  dangerInk: '#B42318',
  dangerTint: '#FDE7E7',
  info: '#2350D8',
  infoTint: '#E6ECFC',
  // Soft division card tints
  divisionIndigoTint: '#EEF0FF',
  divisionEmeraldTint: '#E8F7EE',
  divisionAmberTint: '#FEF3E7',
  divisionSlateTint: '#EFF3F8',
  // Dark mode equivalents
  canvasDark: '#0B1120',
  surfaceDark: '#151E32',
  surfaceElevatedDark: '#1E293B',
  surfaceMutedDark: '#1E293B',
  inkDark: '#F8FAFC',
  textSecondaryDark: '#CBD5E1',
  textMutedDark: '#94A3B8',
  borderDark: '#293548',
  indigoDarkMode: '#818CF8',
  indigoSoftDark: '#1E2246',
  indigoBorderDark: '#4338CA',
} as const;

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
}

export const lightColors: ColorTheme = {
  background: palette.bgLight,
  surface: palette.surfaceLight,
  surfaceElevated: '#FFFFFF',
  surfaceMuted: claudePalette.surfaceMutedLight,
  surfaceSubtle: claudePalette.surfaceSubtleLight,
  text: palette.inkLight,
  textSecondary: palette.mutedLight,
  textMuted: '#888B82',
  border: palette.lineLight,
  borderSubtle: '#F0EFEA',
  primary: palette.green,
  primaryDark: palette.greenDark,
  primaryLight: palette.greenLight,
  onPrimary: palette.white,
  accent: claudePalette.indigo,
  accentDark: claudePalette.indigoDeep,
  accentLight: claudePalette.indigoSoft,
  accentBorder: claudePalette.indigoBorder,
  navy: claudePalette.navy,
  onNavy: '#FFFFFF',
  badgeSuccess: claudePalette.emeraldBadge,
  success: '#327857',
  successLight: '#E5EEE5',
  danger: palette.red,
  dangerLight: palette.redLight,
  warning: palette.amber,
  warningLight: palette.amberLight,
  info: palette.blue,
  infoLight: palette.blueLight,
  cardBg: palette.surfaceLight,
  cardTrack: '#EAECE7',
};

export const darkColors: ColorTheme = {
  background: palette.bgDark,
  surface: palette.surfaceDark,
  surfaceElevated: '#2A302A',
  surfaceMuted: claudePalette.surfaceMutedDark,
  surfaceSubtle: '#1E252B',
  text: palette.inkDark,
  textSecondary: palette.mutedDark,
  textMuted: '#7A837A',
  border: palette.lineDark,
  borderSubtle: '#2E352F',
  primary: palette.greenAccentDark,
  primaryDark: '#5BA87E',
  primaryLight: '#1C2920',
  onPrimary: '#122B1D',
  accent: claudePalette.indigoDarkMode,
  accentDark: '#A5B4FC',
  accentLight: claudePalette.indigoSoftDark,
  accentBorder: claudePalette.indigoBorderDark,
  navy: '#0F172A',
  onNavy: '#F8FAFC',
  badgeSuccess: '#22C55E',
  success: palette.greenAccentDark,
  successLight: '#1F3427',
  danger: palette.redDark,
  dangerLight: '#3D1C19',
  warning: palette.amberDark,
  warningLight: '#3B2F17',
  info: palette.blueDark,
  infoLight: '#1B2C3D',
  cardBg: palette.surfaceDark,
  cardTrack: '#2E362F',
};
