import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { Spacing } from '../tokens/spacing';

export interface RowProps extends ViewProps {
  gap?: Spacing;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
  children?: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}

export const Row: React.FC<RowProps> = ({
  gap = 'sm',
  align = 'center',
  justify,
  wrap = false,
  children,
  style,
  ...rest
}) => {
  const { spacing } = useAppTheme();

  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: align,
    gap: spacing[gap],
    ...(justify && { justifyContent: justify }),
    ...(wrap && { flexWrap: 'wrap' }),
  };

  return (
    <View style={[rowStyle, style]} {...rest}>
      {children}
    </View>
  );
};
