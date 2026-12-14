import React from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { fontFamilies } from '../tokens/typography';
import { AppText } from '../primitives/AppText';
import { useLanguageStore } from '@/i18n';

export interface FormTextInputProps extends TextInputProps {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  containerStyle?: ViewStyle;
}

export const FormTextInput: React.FC<FormTextInputProps> = ({
  label,
  error,
  required,
  hint,
  containerStyle,
  style,
  ...rest
}) => {
  const { theme, radius } = useAppTheme();
  const language = useLanguageStore((s) => s.language);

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
            fontFamily: language === 'mr' ? fontFamilies.marathiFallback : fontFamilies.sans,
          },
          style,
        ]}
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
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  helperText: {
    marginTop: 4,
  },
});
