import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface FormTextAreaProps extends TextInputProps {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  rows?: number;
  containerStyle?: ViewStyle;
}

export const FormTextArea: React.FC<FormTextAreaProps> = ({
  label,
  error,
  required,
  hint,
  rows = 4,
  containerStyle,
  style,
  ...rest
}) => {
  const { theme, radius } = useAppTheme();
  const minHeight = Math.max(90, rows * 22);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={styles.labelRow}>
        <AppText variant="label" weight="600">
          {label}
        </AppText>
        {required && (
          <AppText variant="label" color={theme.danger}>
            *
          </AppText>
        )}
      </View>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : theme.border,
            color: theme.text,
            borderRadius: radius.md,
            minHeight,
          },
          style,
        ]}
        multiline
        textAlignVertical="top"
        placeholderTextColor={theme.textMuted}
        {...rest}
      />
      {hint && !error && (
        <AppText variant="caption" tone="muted" style={styles.helperText}>
          {hint}
        </AppText>
      )}
      {error && (
        <AppText variant="caption" color={theme.danger} style={styles.helperText}>
          {error}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  helperText: {
    marginTop: 4,
  },
});
