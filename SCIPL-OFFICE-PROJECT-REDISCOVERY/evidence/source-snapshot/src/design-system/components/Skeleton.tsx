import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { Radius } from '../tokens/radius';

export interface SkeletonProps {
  width?: number | string;
  height?: number;
  radius?: Radius;
  style?: ViewStyle;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  radius: radKey = 'sm',
  style,
}) => {
  const { theme, radius } = useAppTheme();

  return (
    <View
      style={[
        {
          width: width as ViewStyle['width'],
          height,
          backgroundColor: theme.borderSubtle,
          borderRadius: radius[radKey],
        },
        style,
      ]}
    />
  );
};
