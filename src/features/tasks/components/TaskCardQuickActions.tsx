import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import type { ResolvedTaskAction, ResolvedTaskActions } from '../hooks/taskActionResolver';

export interface TaskCardQuickActionsProps {
  taskId: string;
  quickActions: ResolvedTaskActions;
  actionPending?: boolean;
  onOpen: () => void;
  onQuickAction: (action: ResolvedTaskAction) => void;
  onOpenOverflow?: () => void;
}

export const TaskCardQuickActions: React.FC<TaskCardQuickActionsProps> = ({
  taskId,
  quickActions,
  actionPending = false,
  onOpen,
  onQuickAction,
  onOpenOverflow,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  if (!quickActions.canOpen && !quickActions.primaryAction) {
    return null;
  }

  return (
    <View style={[styles.quickActionRow, { borderTopColor: theme.border }]}>
      {quickActions.canOpen ? (
        <Pressable
          testID={`task-card-open-${taskId}`}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={t('tasks.quickActions.open')}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              borderColor: theme.border,
              backgroundColor: pressed ? theme.surfaceSubtle : theme.surface,
              borderRadius: radius.sm,
            },
          ]}
        >
          <AppIcon name="ExternalLink" size={13} color={theme.textSecondary} />
          <AppText variant="captionMedium" tone="secondary" weight="500">
            {t('tasks.quickActions.open')}
          </AppText>
        </Pressable>
      ) : null}

      {quickActions.primaryAction ? (
        <Pressable
          testID={`task-card-primary-${taskId}`}
          disabled={actionPending}
          onPress={() => onQuickAction(quickActions.primaryAction!)}
          accessibilityRole="button"
          accessibilityLabel={t(quickActions.primaryAction.labelKey)}
          style={({ pressed }) => [
            styles.quickBtn,
            {
              borderColor: theme.primary,
              backgroundColor:
                quickActions.primaryAction?.variant === 'primary'
                  ? theme.expressiveBlueSoft
                  : theme.surface,
              borderRadius: radius.sm,
              opacity: actionPending ? 0.5 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <AppIcon name={quickActions.primaryAction.icon} size={13} color={theme.primary} />
          <AppText variant="captionMedium" color={theme.primary} weight="600">
            {t(quickActions.primaryAction.labelKey)}
          </AppText>
        </Pressable>
      ) : null}

      {quickActions.overflowActions.length > 0 && onOpenOverflow ? (
        <Pressable
          testID={`task-card-overflow-${taskId}`}
          disabled={actionPending}
          onPress={onOpenOverflow}
          accessibilityRole="button"
          accessibilityLabel={t('tasks.quickActions.moreActions')}
          style={({ pressed }) => [
            styles.overflowBtn,
            {
              borderColor: theme.border,
              backgroundColor: pressed ? theme.surfaceSubtle : theme.surface,
              borderRadius: radius.sm,
            },
          ]}
        >
          <AppIcon name="MoreHorizontal" size={14} color={theme.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    minHeight: 30,
  },
  overflowBtn: {
    marginLeft: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    minHeight: 30,
    minWidth: 32,
  },
});
