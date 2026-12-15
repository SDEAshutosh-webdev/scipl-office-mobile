import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface UserSelectorFieldProps {
  label: string;
  valueLabel: string | null;
  required?: boolean;
  hasSelection: boolean;
  errorMessage?: string;
  onPress: () => void;
  onClear?: () => void;
}

export const UserSelectorField: React.FC<UserSelectorFieldProps> = ({
  label,
  valueLabel,
  required = false,
  hasSelection,
  errorMessage,
  onPress,
  onClear,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <AppText variant="label" weight="600">
          {label}
          {required ? ' *' : ''}
        </AppText>
        {!required && hasSelection && onClear ? (
          <Pressable onPress={onClear}>
            <AppText variant="caption" tone="primary">
              {t('workspace.common.clear')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onPress}
        style={[
          styles.button,
          {
            borderColor: errorMessage ? theme.danger : theme.border,
            backgroundColor: theme.surface,
            borderRadius: radius.md,
          },
        ]}
      >
        <AppText variant="body" tone={valueLabel ? 'primary' : 'muted'} style={styles.flexOne}>
          {valueLabel ?? (required ? t('workspace.common.select') : t('workspace.common.optional'))}
        </AppText>
        <AppIcon name="Search" size={16} color={theme.textMuted} />
      </Pressable>
      {errorMessage ? (
        <AppText variant="caption" tone="danger">
          {errorMessage}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  field: { gap: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  flexOne: { flex: 1 },
});
