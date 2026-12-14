import { TextStyle, Platform } from 'react-native';

/**
 * Primary font stack: Plus Jakarta Sans where installed/supported,
 * with automatic Devanagari (Marathi) system fallback on iOS & Android.
 */
export const fontFamilies = {
  sans: Platform.select({
    ios: 'Plus Jakarta Sans',
    android: 'PlusJakartaSans-Regular',
    default: 'System',
  }),
  display: Platform.select({
    ios: 'Playfair Display',
    android: 'PlayfairDisplay-SemiBold',
    default: 'serif',
  }),
  marathiFallback: Platform.select({
    ios: 'Kohinoor Devanagari',
    android: 'sans-serif',
    web: "'Plus Jakarta Sans', 'Noto Sans Devanagari', 'Kohinoor Devanagari', system-ui, sans-serif",
    default: 'System',
  }),
};

export function resolveTypographyStyle(
  variantStyle: TextStyle,
  isMarathi: boolean
): TextStyle {
  if (!isMarathi) {
    return variantStyle;
  }
  const baseLineHeight = variantStyle.lineHeight ?? (variantStyle.fontSize ? variantStyle.fontSize * 1.4 : 20);
  return {
    ...variantStyle,
    fontFamily: fontFamilies.marathiFallback,
    // Disable Latin letter-spacing and uppercase transforms so Devanagari matras and conjuncts shape cleanly
    letterSpacing: 0,
    ...(variantStyle.textTransform === 'uppercase' ? { textTransform: 'none' } : {}),
    lineHeight: Math.ceil(baseLineHeight * 1.12),
  };
}

const fontFamily = fontFamilies.sans;
const displayFontFamily = fontFamilies.display;

export const tabularNums: TextStyle = {
  fontVariant: ['tabular-nums'],
};

export const typography: Record<string, TextStyle> = {
  displayTitle: {
    fontFamily: displayFontFamily,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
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
