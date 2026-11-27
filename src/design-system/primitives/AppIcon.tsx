import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';

export interface AppIconProps extends ViewProps {
  name: string;
  size?: number;
  color?: string;
  children?: React.ReactNode;
}

export const AppIcon: React.FC<AppIconProps> = ({
  size = 20,
  children,
  style,
  ...rest
}) => {

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style as ViewStyle,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
};
