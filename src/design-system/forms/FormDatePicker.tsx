import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIcon } from '../primitives/AppIcon';

export interface FormDatePickerProps {
  label: string;
  value: string; // ISO date string e.g. YYYY-MM-DD
  onChange: (dateStr: string) => void;
  required?: boolean;
  error?: string;
}

export const FormDatePicker: React.FC<FormDatePickerProps> = ({
  label,
  value,
  onChange,
  required,
  error,
}) => {
  const { theme, radius } = useAppTheme();

  // Quick preset shortcuts: Today, Tomorrow, Next Week
  const setQuickDate = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    onChange(d.toISOString().split('T')[0]);
  };

  return (
    <View style={styles.container}>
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
      <View
        style={[
          styles.inputCard,
          {
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AppIcon name="Calendar" size={16} color={theme.textMuted} />
          <AppText variant="bodyMedium" weight="500">
            {value || 'Select date'}
          </AppText>
        </View>
        <View style={styles.quickShortcuts}>
          <Pressable
            style={[styles.shortcut, { backgroundColor: theme.primaryLight }]}
            onPress={() => setQuickDate(0)}
          >
            <AppText variant="captionMedium" color={theme.primary}>
              Today
            </AppText>
          </Pressable>
          <Pressable
            style={[styles.shortcut, { backgroundColor: theme.primaryLight }]}
            onPress={() => setQuickDate(1)}
          >
            <AppText variant="captionMedium" color={theme.primary}>
              Tomorrow
            </AppText>
          </Pressable>
          <Pressable
            style={[styles.shortcut, { backgroundColor: theme.primaryLight }]}
            onPress={() => setQuickDate(7)}
          >
            <AppText variant="captionMedium" color={theme.primary}>
              +1 Wk
            </AppText>
          </Pressable>
        </View>
      </View>
      {error && (
        <AppText variant="caption" color={theme.danger} style={styles.error}>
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
  inputCard: {
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
  },
  quickShortcuts: {
    flexDirection: 'row',
    gap: 6,
  },
  shortcut: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  error: {
    marginTop: 4,
  },
});
