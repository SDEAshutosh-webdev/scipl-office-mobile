import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppIcon } from '../primitives/AppIcon';
import { AppText } from '../primitives/AppText';

export interface FormErrorProps {
  error?: string | null;
}

export const FormError: React.FC<FormErrorProps> = ({ error }) => {
  const { theme, radius } = useAppTheme();

  if (!error) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.dangerLight,
          borderColor: theme.danger,
          borderRadius: radius.md,
        },
      ]}
      accessibilityRole="alert"
    >
      <AppIcon name="AlertCircle" size={16} color={theme.danger} />
      <AppText variant="bodyMedium" color={theme.danger} weight="500" style={styles.text}>
        {error}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
    marginVertical: 8,
  },
  text: {
    flex: 1,
  },
});
