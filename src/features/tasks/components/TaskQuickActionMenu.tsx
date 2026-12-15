import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import type { ResolvedTaskAction } from '../hooks/taskActionResolver';

export interface TaskQuickActionMenuProps {
  visible: boolean;
  taskTitle: string;
  actions: ResolvedTaskAction[];
  disabled?: boolean;
  onSelect: (action: ResolvedTaskAction) => void;
  onClose: () => void;
}

export const TaskQuickActionMenu: React.FC<TaskQuickActionMenuProps> = ({
  visible,
  taskTitle,
  actions,
  disabled = false,
  onSelect,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      title={t('tasks.quickActions.moreActions')}
      onClose={onClose}
    >
      <View style={styles.container}>
        <AppText variant="caption" tone="secondary" numberOfLines={2}>
          {taskTitle}
        </AppText>
        <View style={styles.list}>
          {actions.map((action) => (
            <Pressable
              key={action.id}
              testID={`task-overflow-action-${action.id}`}
              disabled={disabled}
              onPress={() => {
                onClose();
                onSelect(action);
              }}
              accessibilityRole="button"
              accessibilityLabel={t(action.labelKey)}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: pressed ? theme.surfaceSubtle : theme.surface,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                  opacity: disabled ? 0.5 : 1,
                },
              ]}
            >
              <AppIcon name={action.icon} size={18} color={theme.primary} />
              <AppText variant="bodyMedium" weight="500" style={styles.label}>
                {t(action.labelKey)}
              </AppText>
              <AppIcon name="ChevronRight" size={16} color={theme.textMuted} />
            </Pressable>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: { gap: 12 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 10,
  },
  label: { flex: 1 },
});
