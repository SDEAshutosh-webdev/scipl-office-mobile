import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';

export interface BottomSheetLayoutProps {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const BottomSheetLayout: React.FC<BottomSheetLayoutProps> = ({
  header,
  footer,
  children,
}) => {
  const { spacing } = useAppTheme();

  return (
    <View style={styles.container}>
      {header && <View style={[styles.header, { marginBottom: spacing.md }]}>{header}</View>}
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer && <View style={[styles.footer, { marginTop: spacing.md }]}>{footer}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  header: {
    width: '100%',
  },
  scroll: {
    maxHeight: 400,
  },
  footer: {
    width: '100%',
  },
});
