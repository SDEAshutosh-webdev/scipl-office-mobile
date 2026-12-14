import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from './AppText';

export interface BadgeProps {
  label: string;
  tone?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  tone = 'default',
  size = 'md',
  style,
}) => {
  const { theme, radius } = useAppTheme();

  const getColors = () => {
    switch (tone) {
      case 'success':
        return { bg: theme.successLight, text: theme.success };
      case 'danger':
        return { bg: theme.dangerLight, text: theme.danger };
      case 'warning':
        return { bg: theme.warningLight, text: theme.warning };
      case 'info':
        return { bg: theme.infoLight, text: theme.info };
      case 'default':
      default:
        return { bg: theme.borderSubtle, text: theme.textSecondary };
    }
  };

  const colors = getColors();

  return (
    <View
      style={[
        {
          backgroundColor: colors.bg,
          borderRadius: radius.full,
          paddingHorizontal: size === 'sm' ? 6 : 8,
          paddingVertical: size === 'sm' ? 2 : 4,
          alignSelf: 'flex-start',
        },
        style,
      ]}
    >
      <AppText variant="captionMedium" color={colors.text}>
        {label}
      </AppText>
    </View>
  );
};
