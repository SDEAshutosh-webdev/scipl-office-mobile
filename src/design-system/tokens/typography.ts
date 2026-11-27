import { TextStyle, Platform } from 'react-native';

const fontFamily = Platform.select({
  ios: 'System',
  android: 'Roboto',
  default: 'System',
});

export const typography: Record<string, TextStyle> = {
  h1: {
    fontFamily,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  h2: {
    fontFamily,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  h3: {
    fontFamily,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  title: {
    fontFamily,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '650' as TextStyle['fontWeight'],
  },
  body: {
    fontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  bodyMedium: {
    fontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '550' as TextStyle['fontWeight'],
  },
  label: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  caption: {
    fontFamily,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '400',
  },
  captionMedium: {
    fontFamily,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
  },
  metric: {
    fontFamily,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  metricSmall: {
    fontFamily,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '650' as TextStyle['fontWeight'],
  },
  kpiNumber: {
    fontFamily,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
  },
  kpiLabel: {
    fontFamily,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
};
