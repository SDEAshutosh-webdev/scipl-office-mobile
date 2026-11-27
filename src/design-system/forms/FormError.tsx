import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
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
          borderRadius: radius.sm,
        },
      ]}
      accessibilityRole="alert"
    >
      <AppText variant="bodyMedium" color={theme.danger} weight="600">
        ⚠️ {error}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 10,
    borderWidth: 1,
    marginVertical: 10,
  },
});
