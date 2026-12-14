import React from 'react';
import { Text, TextProps, TextStyle, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { fontFamilies, resolveTypographyStyle } from '../tokens/typography';
import { useLanguageStore } from '@/i18n';

export interface AppTextProps extends TextProps {
  variant?: 'h1' | 'h2' | 'h3' | 'title' | 'body' | 'bodyMedium' | 'label' | 'caption' | 'captionMedium' | 'metric' | 'metricSmall' | 'kpiNumber' | 'kpiLabel';
  color?: string;
  tone?: 'default' | 'secondary' | 'muted' | 'primary' | 'success' | 'danger' | 'warning' | 'info';
  align?: TextStyle['textAlign'];
  weight?: TextStyle['fontWeight'];
  children: React.ReactNode;
}

export const AppText: React.FC<AppTextProps> = ({
  variant = 'body',
  color,
  tone = 'default',
  align,
  weight,
  style,
  children,
  ...rest
}) => {
  const { theme, typography } = useAppTheme();
  const language = useLanguageStore((s) => s.language);

  const getToneColor = () => {
    switch (tone) {
      case 'secondary':
        return theme.textSecondary;
      case 'muted':
        return theme.textMuted;
      case 'primary':
        return theme.primary;
      case 'success':
        return theme.success;
      case 'danger':
        return theme.danger;
      case 'warning':
        return theme.warning;
      case 'info':
        return theme.info;
      case 'default':
      default:
        return theme.text;
    }
  };

  const textColor = color || getToneColor();
  const isMarathi = language === 'mr';
  const baseFontStyle = typography[variant] || typography.body;
  const fontStyle = resolveTypographyStyle(baseFontStyle, isMarathi);

  let marathiProtection: TextStyle | undefined;
  if (isMarathi) {
    const flatCaller = style ? StyleSheet.flatten(style) : undefined;
    const callerFontSize = flatCaller?.fontSize;
    const callerLineHeight = flatCaller?.lineHeight;
    marathiProtection = {
      fontFamily: fontFamilies.marathiFallback,
      letterSpacing: 0,
      ...(flatCaller?.textTransform === 'uppercase' || fontStyle.textTransform === 'uppercase'
        ? { textTransform: 'none' }
        : {}),
      ...(callerFontSize !== undefined && callerLineHeight === undefined
        ? { lineHeight: Math.ceil(callerFontSize * 1.48) }
        : {}),
    };
  }

  return (
    <Text
      style={[
        fontStyle,
        { color: textColor },
        align ? { textAlign: align } : undefined,
        weight ? { fontWeight: weight } : undefined,
        style,
        marathiProtection,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};
