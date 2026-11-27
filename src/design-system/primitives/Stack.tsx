import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { Spacing } from '../tokens/spacing';

export interface StackProps extends ViewProps {
  gap?: Spacing;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  children?: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
}

export const Stack: React.FC<StackProps> = ({
  gap = 'sm',
  align,
  justify,
  children,
  style,
  ...rest
}) => {
  const { spacing } = useAppTheme();

  const stackStyle: ViewStyle = {
    flexDirection: 'column',
    gap: spacing[gap],
    ...(align && { alignItems: align }),
    ...(justify && { justifyContent: justify }),
  };

  return (
    <View style={[stackStyle, style]} {...rest}>
      {children}
    </View>
  );
};
