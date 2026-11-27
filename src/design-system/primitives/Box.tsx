import React from 'react';
import { View, ViewProps, StyleSheet, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { Spacing } from '../tokens/spacing';
import { Radius } from '../tokens/radius';

export interface BoxProps extends ViewProps {
  p?: Spacing;
  px?: Spacing;
  py?: Spacing;
  pt?: Spacing;
  pb?: Spacing;
  pl?: Spacing;
  pr?: Spacing;
  m?: Spacing;
  mx?: Spacing;
  my?: Spacing;
  bg?: string;
  radius?: Radius;
  border?: boolean;
  borderColor?: string;
  style?: ViewStyle | ViewStyle[];
  children?: React.ReactNode;
}

export const Box: React.FC<BoxProps> = ({
  p,
  px,
  py,
  pt,
  pb,
  pl,
  pr,
  m,
  mx,
  my,
  bg,
  radius: radKey,
  border,
  borderColor,
  style,
  children,
  ...rest
}) => {
  const { theme, spacing, radius } = useAppTheme();

  const boxStyle: ViewStyle = {
    ...(p !== undefined && { padding: spacing[p] }),
    ...(px !== undefined && { paddingHorizontal: spacing[px] }),
    ...(py !== undefined && { paddingVertical: spacing[py] }),
    ...(pt !== undefined && { paddingTop: spacing[pt] }),
    ...(pb !== undefined && { paddingBottom: spacing[pb] }),
    ...(pl !== undefined && { paddingLeft: spacing[pl] }),
    ...(pr !== undefined && { paddingRight: spacing[pr] }),
    ...(m !== undefined && { margin: spacing[m] }),
    ...(mx !== undefined && { marginHorizontal: spacing[mx] }),
    ...(my !== undefined && { marginVertical: spacing[my] }),
    ...(bg !== undefined && { backgroundColor: bg }),
    ...(radKey !== undefined && { borderRadius: radius[radKey] }),
    ...(border && {
      borderWidth: StyleSheet.hairlineWidth * 1.5,
      borderColor: borderColor || theme.border,
    }),
  };

  return (
    <View style={[boxStyle, style]} {...rest}>
      {children}
    </View>
  );
};
