import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { TaskItem } from '@/contracts/models';

export interface TaskCardProps {
  task: TaskItem;
  onPress: () => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({ task, onPress }) => {
  const { theme, radius } = useAppTheme();

  const formatDue = (isoString: string) => {
    const d = new Date(isoString);
    const now = new Date();
    const diffHours = Math.round((d.getTime() - now.getTime()) / (3600 * 1000));

    if (diffHours < 0) {
      return { text: `Overdue by ${Math.abs(diffHours)}h`, isOverdue: true };
    }
    if (diffHours < 24) {
      return { text: `Due in ${diffHours}h`, isOverdue: false };
    }
    return {
      text: `Due ${d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`,
      isOverdue: false,
    };
  };

  const dueInfo = formatDue(task.dueAtUtc);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Task ${task.title}, status ${task.status}`}
    >
      <View style={styles.topRow}>
        <StatusBadge status={task.status} size="sm" />
        <AppText
          variant="captionMedium"
          color={
            task.priority === 'Urgent'
              ? theme.danger
              : task.priority === 'High'
              ? theme.warning
              : theme.textMuted
          }
        >
          {task.priority} Priority
        </AppText>
        <AppText
          variant="caption"
          color={dueInfo.isOverdue ? theme.danger : theme.textSecondary}
          weight={dueInfo.isOverdue ? '700' : '500'}
          style={styles.dueText}
        >
          {dueInfo.text}
        </AppText>
      </View>

      <AppText variant="title" weight="700" numberOfLines={2} style={styles.title}>
        {task.title}
      </AppText>

      <View style={styles.assigneeRow}>
        <AppText variant="caption" tone="muted">
          To: <AppText variant="captionMedium" tone="default">{task.assignedTo.name}</AppText>
          {task.teamName ? ` · ${task.teamName}` : ''}
        </AppText>
      </View>

      <View style={styles.assignerRow}>
        <AppText variant="caption" tone="muted">
          By: <AppText variant="caption" tone="secondary">{task.assignedBy.name} ({task.assignedBy.designation || 'Lead'})</AppText>
        </AppText>
      </View>

      <View style={styles.progressRow}>
        <ProgressBar
          progress={task.progressPercentage}
          height={4}
          color={
            task.status === 'Closed'
              ? theme.success
              : task.status === 'Hold'
              ? theme.danger
              : theme.primary
          }
          style={styles.progressBar}
        />
        <AppText variant="captionMedium" tone="secondary">
          {task.progressPercentage}%
        </AppText>
      </View>

      {(task.attachmentsCount > 0 ||
        task.commentsCount > 0 ||
        task.recurrenceLabel ||
        task.divisionName ||
        task.workflowSnapshot?.currentStageCode ||
        task.assignmentBatchId) ? (
        <View style={styles.metaFooter}>
          {task.workflowSnapshot?.currentStageCode ? (
            <AppText variant="caption" color={theme.accent} weight="700">
              ● {task.workflowSnapshot.currentStageCode.toUpperCase()}
            </AppText>
          ) : null}
          {task.assignmentBatchId ? (
            <AppText variant="caption" tone="muted">
              [Batch]
            </AppText>
          ) : null}
          {task.divisionName ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {task.divisionName}
            </AppText>
          ) : null}
          {task.recurrenceLabel ? (
            <AppText variant="caption" color={theme.accent} weight="600">
              ↻ {task.recurrenceLabel}
            </AppText>
          ) : null}
          {task.attachmentsCount > 0 ? (
            <AppText variant="caption" tone="muted">
              📎 {task.attachmentsCount}
            </AppText>
          ) : null}
          {task.commentsCount > 0 ? (
            <AppText variant="caption" tone="muted">
              💬 {task.commentsCount}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 14,
    borderWidth: 1,
    marginBottom: 10,
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  dueText: {
    marginLeft: 'auto',
  },
  title: {
    marginBottom: 4,
    lineHeight: 20,
  },
  assigneeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assignerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  progressBar: {
    flex: 1,
  },
  metaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
});
