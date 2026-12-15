import React from 'react';
import {
  Pressable,
  PressableProps,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from './AppText';

export interface AppButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export const AppButton: React.FC<AppButtonProps> = ({
  label,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  trailingIcon,
  fullWidth = false,
  disabled,
  style,
  onPress,
  ...rest
}) => {
  const { theme, radius, motion } = useAppTheme();

  const getHeight = () => {
    switch (size) {
      case 'sm':
        return 38;
      case 'lg':
        return 52;
      case 'md':
      default:
        return 46;
    }
  };

  const getPaddingHorizontal = () => {
    switch (size) {
      case 'sm':
        return 12;
      case 'lg':
        return 20;
      case 'md':
      default:
        return 16;
    }
  };

  const getContainerStyle = (pressed: boolean): ViewStyle => {
    let bg = theme.primary;
    let borderColor = 'transparent';
    let borderWidth = 0;

    if (variant === 'secondary') {
      bg = theme.surface;
      borderColor = theme.border;
      borderWidth = 1;
    } else if (variant === 'ghost') {
      bg = 'transparent';
    } else if (variant === 'danger') {
      bg = theme.danger;
    }

    return {
      minHeight: getHeight(),
      paddingVertical: 6,
      paddingHorizontal: getPaddingHorizontal(),
      borderRadius: radius.md,
      backgroundColor: bg,
      borderColor,
      borderWidth,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      opacity: disabled || loading ? 0.5 : pressed ? 0.88 : 1,
      transform: [{ scale: pressed && !disabled && !loading ? motion.pressScale : 1 }],
      ...(fullWidth && { width: '100%' }),
    };
  };

  const getTextColor = () => {
    if (variant === 'secondary') return theme.text;
    if (variant === 'ghost') return theme.primary;
    return theme.onPrimary;
  };

  return (
    <Pressable
      style={({ pressed }) => [getContainerStyle(pressed), style]}
      disabled={disabled || loading}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getTextColor()} />
      ) : (
        <>
          {icon}
          <AppText
            variant={size === 'sm' ? 'label' : 'bodyMedium'}
            color={getTextColor()}
            weight="600"
          >
            {label}
          </AppText>
          {trailingIcon}
        </>
      )}
    </Pressable>
  );
};
