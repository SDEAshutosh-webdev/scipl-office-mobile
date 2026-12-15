import { TextStyle, Platform } from 'react-native';

/**
 * Primary font stack: Plus Jakarta Sans where installed/supported,
 * with automatic Devanagari (Marathi) system fallback on iOS, Android & Web.
 */
export const fontFamilies = {
  sans: Platform.select({
    ios: 'Plus Jakarta Sans',
    android: 'PlusJakartaSans-Regular',
    default: 'System',
  }),
  display: Platform.select({
    ios: 'Plus Jakarta Sans',
    android: 'PlusJakartaSans-SemiBold',
    default: 'System',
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
    lineHeight: Math.ceil(baseLineHeight * 1.15),
  };
}

const fontFamily = fontFamilies.sans;

export const tabularNums: TextStyle = {
  fontVariant: ['tabular-nums'],
};

/**
 * UX V3.0 — Expressive yet highly readable typography hierarchy (weights 400–600).
 */
export const typography: Record<string, TextStyle> = {
  displayTitle: {
    fontFamily,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  h1: {
    fontFamily,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  h2: {
    fontFamily,
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  h3: {
    fontFamily,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  title: {
    fontFamily,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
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
    fontWeight: '500',
  },
  label: {
    fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  caption: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400',
  },
  captionMedium: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
  metric: {
    fontFamily,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  metricSmall: {
    fontFamily,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
  },
  kpiNumber: {
    fontFamily,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '600',
  },
  kpiLabel: {
    fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
  },
};
