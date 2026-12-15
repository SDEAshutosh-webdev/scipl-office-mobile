import React from 'react';
import { View, Switch, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface FormSwitchProps {
  label: string;
  description?: string;
  value: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onValueChange: (val: boolean) => void;
}

export const FormSwitch: React.FC<FormSwitchProps> = ({
  label,
  description,
  value,
  disabled,
  accessibilityLabel,
  onValueChange,
}) => {
  const { theme } = useAppTheme();

  return (
    <View style={styles.container}>
      <View style={styles.textContainer}>
        <AppText variant="bodyMedium" weight="500">
          {label}
        </AppText>
        {description && (
          <AppText variant="caption" tone="muted" style={styles.desc}>
            {description}
          </AppText>
        )}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel || label}
        onValueChange={onValueChange}
        trackColor={{ false: theme.border, true: theme.primary }}
        thumbColor="#FFFFFF"
        {...({ activeThumbColor: '#FFFFFF' } as Record<string, unknown>)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  textContainer: {
    flex: 1,
  },
  desc: {
    marginTop: 2,
  },
});
