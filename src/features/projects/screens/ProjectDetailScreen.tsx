import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useProjectDetailQuery } from '../hooks/useProjects';
import { useTaskSummaryQuery, useTasksQuery } from '@/features/tasks/hooks/useTasks';
import { useSessionStore } from '@/engines/session/session.service';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { TaskSummaryCard } from '@/features/tasks/components/TaskSummaryCard';
import { EmptyState } from '@/design-system/components/EmptyState';
import { TaskItem } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export const ProjectDetailScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const canAssign = useSessionStore((s) => s.canSee)('tasks.assign');
  const projectId = route.params?.projectId;

  const { data: project, isLoading } = useProjectDetailQuery(projectId);
  const { data: projectTasks = [] } = useTasksQuery(
    projectId ? { projectId } : undefined,
    Boolean(projectId)
  );
  const {
    data: projectSummary,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
  } = useTaskSummaryQuery(projectId ? { projectId } : undefined, Boolean(projectId));

  const summaryAvailable = Boolean(projectSummary) && !isSummaryError;
  const projectKpiItems: KpiItem[] = [
    { key: 'total', label: t('kpi.total'), value: summaryAvailable ? projectSummary!.total : '--' },
    { key: 'open', label: t('kpi.open'), value: summaryAvailable ? projectSummary!.open : '--', tone: 'info' },
    { key: 'closed', label: t('kpi.closed'), value: summaryAvailable ? projectSummary!.closed : '--', tone: 'success' },
    { key: 'hold', label: t('kpi.hold'), value: summaryAvailable ? projectSummary!.hold : '--', tone: 'danger' },
    { key: 'reopen', label: t('kpi.reopen'), value: summaryAvailable ? projectSummary!.reopened : '--', tone: 'warning' },
    {
      key: 'done',
      label: t('kpi.donePct'),
      value: summaryAvailable ? `${projectSummary!.completionPercentage}%` : '--',
      tone: 'success',
    },
  ];

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  if (!project) {
    return <EmptyState title={t('org.projectNotFound')} description={t('org.projectNotFoundDesc')} />;
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.headerCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <AppText variant="h3" weight="700" style={{ flex: 1 }}>
            {project.name}
          </AppText>
          <Badge
            label={`${project.completionPercentage}% Done`}
            tone="info"
          />
        </View>

        <AppText variant="body" tone="secondary" style={{ marginTop: 4 }}>
          {project.divisionName}
        </AppText>

        <View style={[styles.metaRow, { borderTopColor: theme.border }]}>
          <View style={styles.metaItem}>
            <AppIcon name="User" size={16} color={theme.textMuted} />
            <View style={{ marginLeft: 8 }}>
              <AppText variant="caption" tone="muted">Project Manager</AppText>
              <AppText variant="label" weight="700">
                {project.manager.name}
              </AppText>
            </View>
          </View>

          <View style={styles.metaItem}>
            <AppIcon name="Users" size={16} color={theme.textMuted} />
            <View style={{ marginLeft: 8 }}>
              <AppText variant="caption" tone="muted">Team Members</AppText>
              <AppText variant="label" weight="700">
                {project.memberCount} Staff
              </AppText>
            </View>
          </View>
        </View>

        {canAssign ? (
          <View style={styles.actionRow}>
            <AppButton
              label="Create Task for Project"
              onPress={() =>
                navigation.navigate('AssignTask', {
                  divisionId: project.divisionId,
                  projectId: project.id,
                })
              }
              variant="primary"
            />
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        {isSummaryError ? (
          <AppText variant="caption" tone="muted">
            Project task summary unavailable or restricted.
          </AppText>
        ) : isSummaryLoading && !projectSummary ? (
          <ActivityIndicator color={theme.primary} size="small" />
        ) : (
          <KpiStrip items={projectKpiItems} variant="grid" />
        )}
      </View>

      {/* Associated Tasks Section */}
      <View style={styles.section}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Project Tasks ({projectTasks.length})
        </AppText>
        {projectTasks.length > 0 ? (
          projectTasks.map((task: TaskItem) => (
            <Pressable
              key={task.id}
              onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
              style={{ marginBottom: 10 }}
            >
              <TaskSummaryCard task={task} />
            </Pressable>
          ))
        ) : (
          <EmptyState title="No active tasks" description="No tasks logged under this project" />
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerCard: {
    margin: 16,
    padding: 16,
    borderWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionRow: {
    marginTop: 16,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
