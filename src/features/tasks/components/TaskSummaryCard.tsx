import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { StatusBadge } from '@/design-system/components/StatusBadge';
import { TaskItem } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface TaskSummaryCardProps {
  task: TaskItem;
}

export const TaskSummaryCard: React.FC<TaskSummaryCardProps> = ({ task }) => {
  const { theme, radius } = useAppTheme();
  const { t, locale } = useTranslation();

  const formatDate = (isoString?: string) => {
    if (!isoString) return t('tasks.notSet');
    const d = new Date(isoString);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.badgeRow}>
        <StatusBadge status={task.status} size="md" />
        <View
          style={[
            styles.priorityBadge,
            {
              backgroundColor:
                task.priority === 'Urgent'
                  ? theme.dangerLight
                  : task.priority === 'High'
                  ? theme.warningLight
                  : theme.borderSubtle,
            },
          ]}
        >
          <AppText
            variant="captionMedium"
            color={
              task.priority === 'Urgent'
                ? theme.danger
                : task.priority === 'High'
                ? theme.warning
                : theme.textSecondary
            }
          >
            {task.priority} Priority
          </AppText>
        </View>
        <AppText variant="caption" tone="muted" style={styles.idText}>
          #{task.id}
        </AppText>
      </View>

      <AppText variant="h2" weight="700" style={styles.title}>
        {task.title}
      </AppText>

      <View style={styles.progressSection}>
        <View style={styles.progressLabelRow}>
          <AppText variant="captionMedium" tone="secondary">
            Progress
          </AppText>
          <AppText variant="captionMedium" weight="700">
            {task.progressPercentage}%
          </AppText>
        </View>
        <ProgressBar
          progress={task.progressPercentage ?? 0}
          height={6}
          color={
            task.status === 'Closed'
              ? theme.success
              : task.status === 'Hold'
              ? theme.danger
              : theme.primary
          }
        />
      </View>

      <View style={[styles.metaGrid, { borderTopColor: theme.borderSubtle }]}>
        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Assigned by:
          </AppText>
          <AppText variant="bodyMedium" weight="600" style={styles.metaValue}>
            {task.assignedBy.name}
            {task.assignedBy.designation ? ` (${task.assignedBy.designation})` : ''}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Assigned to:
          </AppText>
          <AppText variant="bodyMedium" weight="600" style={styles.metaValue}>
            {task.assignedTo.name}
            {task.assignedTo.designation ? ` (${task.assignedTo.designation})` : ''}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Team & Org:
          </AppText>
          <AppText variant="bodyMedium" tone="secondary" style={styles.metaValue}>
            {task.teamName || 'Direct'}
            {task.divisionName ? ` · ${task.divisionName}` : ''}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Deadline:
          </AppText>
          <AppText variant="bodyMedium" weight="600" style={styles.metaValue}>
            {formatDate(task.dueAtUtc)}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Assigned on:
          </AppText>
          <AppText variant="bodyMedium" tone="secondary" style={styles.metaValue}>
            {formatDate(task.assignedAtUtc)}
          </AppText>
        </View>

        <View style={styles.metaRow}>
          <AppText variant="caption" tone="muted" style={styles.metaLabel}>
            Schedule:
          </AppText>
          <AppText variant="bodyMedium" tone="secondary" style={styles.metaValue}>
            {task.recurrenceLabel || 'One-time'}
          </AppText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderWidth: 1,
    marginTop: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  idText: {
    marginLeft: 'auto',
  },
  title: {
    lineHeight: 28,
    marginBottom: 12,
  },
  progressSection: {
    gap: 6,
    marginBottom: 14,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaGrid: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  metaLabel: {
    width: 90,
  },
  metaValue: {
    flex: 1,
  },
});
