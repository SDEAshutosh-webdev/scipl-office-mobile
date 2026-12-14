import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIcon } from '../primitives/AppIcon';
import { FormError } from './FormError';

export interface FormTimePickerProps {
  label: string;
  value: string; // e.g. "09:00 AM"
  onChange: (time: string) => void;
  error?: string;
  required?: boolean;
}

const PRESET_TIMES = ['09:00 AM', '11:00 AM', '02:00 PM', '04:00 PM', '06:00 PM'];

export const FormTimePicker: React.FC<FormTimePickerProps> = ({
  label,
  value,
  onChange,
  error,
  required,
}) => {
  const { theme, radius, spacing } = useAppTheme();

  return (
    <View style={[styles.container, { marginBottom: spacing.md }]}>
      <View style={styles.labelRow}>
        <AppText variant="captionMedium" tone="secondary">
          {label}
        </AppText>
        {required && (
          <AppText variant="captionMedium" tone="danger">
            *
          </AppText>
        )}
      </View>

      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : theme.border,
            borderRadius: radius.md,
            padding: spacing.md,
          },
        ]}
      >
        <AppIcon name="Clock" size={18} color={theme.textMuted} />
        <AppText variant="body" weight="600" style={styles.valueText}>
          {value || 'Select execution time'}
        </AppText>
      </View>

      <View style={styles.presetRow}>
        {PRESET_TIMES.map((preset) => {
          const isSelected = value === preset;
          return (
            <Pressable
              key={preset}
              onPress={() => onChange(preset)}
              style={[
                styles.presetChip,
                {
                  backgroundColor: isSelected ? theme.primary : theme.surface,
                  borderColor: isSelected ? theme.primary : theme.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                },
              ]}
            >
              <AppText
                variant="caption"
                weight={isSelected ? '700' : '500'}
                style={{ color: isSelected ? theme.surface : theme.textMuted }}
              >
                {preset}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <FormError error={error} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 4,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    marginBottom: 8,
  },
  valueText: {
    marginLeft: 10,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    borderWidth: 1,
  },
});
