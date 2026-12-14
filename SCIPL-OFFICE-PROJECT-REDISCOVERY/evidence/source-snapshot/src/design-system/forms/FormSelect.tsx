import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface SelectOption {
  label: string;
  value: string;
}

export interface FormSelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  error?: string;
  required?: boolean;
}

export const FormSelect: React.FC<FormSelectProps> = ({
  label,
  value,
  options,
  onSelect,
  error,
  required,
}) => {
  const { theme, radius } = useAppTheme();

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
      <View style={styles.optionsRow}>
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <Pressable
              key={opt.value}
              style={[
                styles.optionBtn,
                {
                  borderRadius: radius.sm,
                  borderColor: isSelected ? theme.primary : theme.border,
                  backgroundColor: isSelected ? theme.primaryLight || '#E8ECE3' : theme.surface,
                },
              ]}
              onPress={() => onSelect(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
            >
              <AppText
                variant="label"
                color={isSelected ? theme.primary : theme.text}
                weight={isSelected ? '700' : '500'}
              >
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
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
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  error: {
    marginTop: 4,
  },
});
