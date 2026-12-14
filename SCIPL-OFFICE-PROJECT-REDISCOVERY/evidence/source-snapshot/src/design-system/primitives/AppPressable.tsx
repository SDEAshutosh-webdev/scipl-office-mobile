import React from 'react';
import { Pressable, PressableProps, ViewStyle, StyleProp } from 'react-native';

export interface AppPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  children: React.ReactNode | ((state: { pressed: boolean }) => React.ReactNode);
}

export const AppPressable: React.FC<AppPressableProps> = ({
  style,
  children,
  disabled,
  ...rest
}) => {
  return (
    <Pressable
      style={(state) => {
        const userStyle = typeof style === 'function' ? style(state) : style;
        return [
          userStyle,
          {
            opacity: disabled ? 0.5 : state.pressed ? 0.78 : 1,
          },
        ];
      }}
      disabled={disabled}
      {...rest}
    >
      {children}
    </Pressable>
  );
};
