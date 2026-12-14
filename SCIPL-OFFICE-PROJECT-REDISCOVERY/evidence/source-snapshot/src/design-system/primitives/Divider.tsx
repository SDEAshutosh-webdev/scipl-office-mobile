import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { Spacing } from '../tokens/spacing';

export interface DividerProps {
  my?: Spacing;
  color?: string;
  style?: ViewStyle;
}

export const Divider: React.FC<DividerProps> = ({ my, color, style }) => {
  const { theme, spacing } = useAppTheme();

  return (
    <View
      style={[
        {
          height: StyleSheet.hairlineWidth * 1.5,
          backgroundColor: color || theme.border,
          width: '100%',
          ...(my && { marginVertical: spacing[my] }),
        },
        style,
      ]}
    />
  );
};
