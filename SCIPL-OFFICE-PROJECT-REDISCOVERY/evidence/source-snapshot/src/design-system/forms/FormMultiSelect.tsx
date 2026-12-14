import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIcon } from '../primitives/AppIcon';
import { FormError } from './FormError';

export interface MultiSelectOption {
  id: string;
  label: string;
  sublabel?: string;
}

export interface FormMultiSelectProps {
  label: string;
  options: MultiSelectOption[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  error?: string;
  required?: boolean;
}

export const FormMultiSelect: React.FC<FormMultiSelectProps> = ({
  label,
  options,
  selectedIds,
  onChange,
  error,
  required,
}) => {
  const { theme, radius, spacing } = useAppTheme();

  const toggleOption = (id: string) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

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

      <View style={styles.chipsContainer}>
        {options.map((option) => {
          const isSelected = selectedIds.includes(option.id);
          return (
            <Pressable
              key={option.id}
              onPress={() => toggleOption(option.id)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: isSelected ? theme.primary : theme.surface,
                  borderColor: isSelected ? theme.primary : theme.border,
                  borderRadius: radius.full,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <AppText
                variant="captionMedium"
                style={{ color: isSelected ? theme.surface : theme.text }}
              >
                {option.label}
              </AppText>
              {isSelected && (
                <View style={styles.checkIcon}>
                  <AppIcon name="Check" size={14} color={theme.surface} />
                </View>
              )}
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
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  checkIcon: {
    marginLeft: 4,
  },
});
