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

export interface ColorTheme {
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderSubtle: string;
  primary: string;
  primaryDark: string;
  primaryLight: string;
  onPrimary: string;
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
  text: palette.inkLight,
  textSecondary: palette.mutedLight,
  textMuted: '#888B82',
  border: palette.lineLight,
  borderSubtle: '#F0EFEA',
  primary: palette.green,
  primaryDark: palette.greenDark,
  primaryLight: palette.greenLight,
  onPrimary: palette.white,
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
  text: palette.inkDark,
  textSecondary: palette.mutedDark,
  textMuted: '#7A837A',
  border: palette.lineDark,
  borderSubtle: '#2E352F',
  primary: palette.greenAccentDark,
  primaryDark: '#5BA87E',
  primaryLight: '#1C2920',
  onPrimary: '#122B1D',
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
