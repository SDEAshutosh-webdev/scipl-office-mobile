import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { Avatar } from '@/design-system/components/Avatar';
import { tabularNums } from '@/design-system/tokens/typography';
import { TaskItem } from '@/contracts/models';
import { useTranslation } from '@/i18n';
import type { ResolvedTaskAction, ResolvedTaskActions } from '../hooks/taskActionResolver';
import { TaskCardQuickActions } from './TaskCardQuickActions';

export interface TaskCardProps {
  task: TaskItem;
  showAssignee?: boolean;
  quickActions?: ResolvedTaskActions;
  onQuickAction?: (action: ResolvedTaskAction) => void;
  onOpenOverflow?: () => void;
  actionPending?: boolean;
  onPress: () => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  showAssignee = true,
  quickActions,
  onQuickAction,
  onOpenOverflow,
  actionPending = false,
  onPress,
}) => {
  const { theme, radius, motion } = useAppTheme();
  const { t, language } = useTranslation();

  const isTerminal = task.status === 'Closed' || task.status === 'Cancelled';

  const formatDue = (isoString: string) => {
    const d = new Date(isoString);
    const locale = language === 'mr' ? 'mr-IN-u-nu-latn' : 'en-IN';
    if (isTerminal) {
      return {
        text: d.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
        isOverdue: false,
        isSoon: false,
      };
    }
    const now = new Date();
    const diffHours = Math.round((d.getTime() - now.getTime()) / (3600 * 1000));

    if (diffHours < 0) {
      return {
        text: t('tasks.dueOverdueHours', { count: Math.abs(diffHours) }),
        isOverdue: true,
        isSoon: false,
      };
    }
    if (diffHours < 24) {
      return {
        text: t('tasks.dueInHours', { count: diffHours }),
        isOverdue: false,
        isSoon: true,
      };
    }
    return {
      text: d.toLocaleDateString(locale, { month: 'short', day: 'numeric' }),
      isOverdue: false,
      isSoon: false,
    };
  };

  const dueInfo = formatDue(task.dueAtUtc);
  const isClosed = task.status === 'Closed';
  const isAttention = task.status === 'Hold' || task.status === 'Reopened';
  const markerColor = isClosed
    ? theme.success
    : isAttention
      ? theme.warning
      : task.status === 'InProgress' || task.status === 'InReview'
        ? theme.primary
        : theme.border;

  const canOpenTask = quickActions ? quickActions.canOpen : true;

  return (
    <Pressable
      disabled={!canOpenTask}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.card,
          opacity: !canOpenTask ? 0.65 : pressed ? 0.9 : 1,
          transform: [{ scale: canOpenTask && pressed ? motion.pressScale : 1 }],
        },
      ]}
      onPress={canOpenTask ? onPress : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}, ${task.status}`}
    >
      {/* Status Marker */}
      <View
        style={[
          styles.statusMarker,
          {
            borderColor: markerColor,
            backgroundColor: isClosed ? theme.expressiveLime : 'transparent',
          },
        ]}
      >
        {isClosed ? <AppIcon name="Check" size={12} color={theme.onExpressiveLime} /> : null}
        {!isClosed && task.status === 'InProgress' ? (
          <View style={[styles.markerDot, { backgroundColor: theme.primary }]} />
        ) : null}
      </View>

      {/* Main Content — Title-First */}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <AppText
            variant="title"
            weight="500"
            numberOfLines={2}
            style={[styles.title, isClosed && { color: theme.textMuted }]}
          >
            {task.title}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          {showAssignee ? (
            <View style={styles.assigneeChip}>
              <Avatar name={task.assignedTo.name} size={20} />
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {task.assignedTo.name}
              </AppText>
            </View>
          ) : null}

          <AppText
            variant="captionMedium"
            color={
              dueInfo.isOverdue
                ? theme.danger
                : dueInfo.isSoon
                  ? theme.onExpressiveYellow
                  : theme.textMuted
            }
            style={[
              tabularNums,
              dueInfo.isSoon && !dueInfo.isOverdue
                ? {
                    backgroundColor: theme.expressiveYellow,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    borderRadius: radius.xs,
                  }
                : undefined,
            ]}
          >
            {dueInfo.text}
          </AppText>

          {task.priority === 'Urgent' || task.priority === 'High' ? (
            <View style={styles.priorityInline}>
              <View
                style={[
                  styles.priorityDot,
                  {
                    backgroundColor:
                      task.priority === 'Urgent' ? theme.danger : theme.warning,
                  },
                ]}
              />
              <AppText
                variant="captionMedium"
                color={task.priority === 'Urgent' ? theme.danger : theme.warning}
              >
                {task.priority === 'Urgent' ? t('tasks.priorityUrgent') : t('tasks.priorityHigh')}
              </AppText>
            </View>
          ) : null}

          <View style={styles.trailingIcons}>
            {(task.attachmentsCount ?? 0) > 0 ? (
              <View style={styles.iconCount}>
                <AppIcon name="Paperclip" size={12} color={theme.textMuted} />
                <AppText variant="caption" tone="muted" style={tabularNums}>
                  {task.attachmentsCount}
                </AppText>
              </View>
            ) : null}
            {(task.commentsCount ?? 0) > 0 ? (
              <View style={styles.iconCount}>
                <AppIcon name="MessageSquare" size={12} color={theme.textMuted} />
                <AppText variant="caption" tone="muted" style={tabularNums}>
                  {task.commentsCount}
                </AppText>
              </View>
            ) : null}
            <StatusBadge status={task.status} size="sm" />
          </View>
        </View>

        {quickActions && onQuickAction ? (
          <TaskCardQuickActions
            taskId={task.id}
            quickActions={quickActions}
            actionPending={actionPending}
            onOpen={onPress}
            onQuickAction={onQuickAction}
            onOpenOverflow={onOpenOverflow}
          />
        ) : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    marginBottom: 6,
    gap: 10,
  },
  statusMarker: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  markerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  content: {
    flex: 1,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  assigneeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priorityInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  trailingIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  iconCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
