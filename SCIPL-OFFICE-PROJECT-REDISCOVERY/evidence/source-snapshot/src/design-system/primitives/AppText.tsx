import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';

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
  const fontStyle = typography[variant] || typography.body;

  return (
    <Text
      style={[
        fontStyle,
        { color: textColor },
        align ? { textAlign: align } : undefined,
        weight ? { fontWeight: weight } : undefined,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};
