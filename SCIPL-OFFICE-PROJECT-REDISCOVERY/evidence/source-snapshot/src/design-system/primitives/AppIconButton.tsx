import React from 'react';
import { Pressable, PressableProps, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';

export interface AppIconButtonProps extends Omit<PressableProps, 'style'> {
  icon: React.ReactNode;
  size?: number;
  onPress?: () => void;
  style?: ViewStyle;
  accessibilityLabel: string;
}

export const AppIconButton: React.FC<AppIconButtonProps> = ({
  icon,
  size = 44,
  onPress,
  disabled,
  style,
  accessibilityLabel,
  ...rest
}) => {
  const { radius, hitTargets } = useAppTheme();
  const minDimension = Math.max(size, hitTargets.iosMin);

  return (
    <Pressable
      style={({ pressed }) => [
        {
          width: minDimension,
          height: minDimension,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.md,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      {...rest}
    >
      {icon}
    </Pressable>
  );
};
