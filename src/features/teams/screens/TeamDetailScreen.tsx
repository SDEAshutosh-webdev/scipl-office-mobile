import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useTeamDetailQuery } from '../hooks/useTeams';
import { useEmployeesQuery } from '@/features/employees/hooks/useEmployees';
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

export const TeamDetailScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const canSee = useSessionStore((s) => s.canSee);
  const canAssign = canSee('tasks.assign');
  const canViewPeople = canSee('employees.read') || canSee('employees.view');
  const teamId = route.params?.teamId;

  const { data: team, isLoading } = useTeamDetailQuery(teamId);
  const { data: members } = useEmployeesQuery(
    canViewPeople && teamId ? { teamId } : undefined,
    Boolean(canViewPeople && teamId)
  );
  const { data: teamTasks = [] } = useTasksQuery(
    teamId ? { teamId } : undefined,
    Boolean(teamId)
  );
  const { data: teamSummary, isLoading: isSummaryLoading, isError: isSummaryError } = useTaskSummaryQuery(
    teamId ? { teamId } : undefined,
    Boolean(teamId)
  );

  const summaryAvailable = Boolean(teamSummary) && !isSummaryError;
  const teamKpiItems: KpiItem[] = [
    { key: 'total', label: t('kpi.total'), value: summaryAvailable ? teamSummary!.total : '--' },
    { key: 'open', label: t('kpi.open'), value: summaryAvailable ? teamSummary!.open : '--', tone: 'info' },
    { key: 'closed', label: t('kpi.closed'), value: summaryAvailable ? teamSummary!.closed : '--', tone: 'success' },
    { key: 'hold', label: t('kpi.hold'), value: summaryAvailable ? teamSummary!.hold : '--', tone: 'danger' },
    { key: 'reopen', label: t('kpi.reopen'), value: summaryAvailable ? teamSummary!.reopened : '--', tone: 'warning' },
    {
      key: 'done',
      label: t('kpi.donePct'),
      value: summaryAvailable ? `${teamSummary!.completionPercentage}%` : '--',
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

  if (!team) {
    return <EmptyState title={t('org.teamNotFound')} description={t('org.teamNotFoundDesc')} />;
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
        <AppText variant="h3" weight="700">
          {team.name}
        </AppText>
        <AppText variant="body" tone="secondary" style={{ marginTop: 4 }}>
          {team.divisionName}
        </AppText>

        <View style={[styles.metaRow, { borderTopColor: theme.border }]}>
          <View style={styles.metaItem}>
            <AppIcon name="User" size={16} color={theme.textMuted} />
            <View style={{ marginLeft: 8 }}>
              <AppText variant="caption" tone="muted">Team Lead</AppText>
              <AppText variant="label" weight="700">
                {team.lead.name}
              </AppText>
            </View>
          </View>

          <View style={styles.metaItem}>
            <AppIcon name="Users" size={16} color={theme.textMuted} />
            <View style={{ marginLeft: 8 }}>
              <AppText variant="caption" tone="muted">Members</AppText>
              <AppText variant="label" weight="700">
                {team.memberCount}
              </AppText>
            </View>
          </View>
        </View>

        {canAssign ? (
          <View style={styles.actionRow}>
            <AppButton
              label="Assign Task to Team"
              onPress={() =>
                navigation.navigate('AssignTask', {
                  divisionId: team.divisionId,
                  teamId: team.id,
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
            Team task summary unavailable or restricted.
          </AppText>
        ) : isSummaryLoading && !teamSummary ? (
          <ActivityIndicator color={theme.primary} size="small" />
        ) : (
          <KpiStrip items={teamKpiItems} variant="grid" />
        )}
      </View>

      {/* Members Section */}
      {canViewPeople ? (
        <View style={styles.section}>
          <AppText variant="label" weight="700" style={styles.sectionTitle}>
            Team Members ({members?.length || 0})
          </AppText>
        {members && members.length > 0 ? (
          members.map((emp) => (
            <Pressable
              key={emp.id}
              onPress={() => navigation.navigate('EmployeeDetail', { employeeId: emp.id })}
              style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, marginBottom: 8 }]}
            >
              <View
                style={[
                  styles.memberCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <AppText variant="label" weight="700">
                    {emp.name}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {emp.designation} • {emp.employeeCode}
                  </AppText>
                </View>
                <Badge
                  label={emp.todayAttendance ?? 'Unknown'}
                  tone={emp.todayAttendance === 'Present' ? 'success' : 'warning'}
                  size="sm"
                />
              </View>
            </Pressable>
          ))
          ) : (
            <EmptyState title="No members listed" description="No employees assigned to this team" />
          )}
        </View>
      ) : null}

      {/* Tasks Section */}
      <View style={styles.section}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Team Tasks ({teamTasks.length})
        </AppText>
        {teamTasks.length > 0 ? (
          teamTasks.map((task: TaskItem) => (
            <Pressable
              key={task.id}
              onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
              style={{ marginBottom: 10 }}
            >
              <TaskSummaryCard task={task} />
            </Pressable>
          ))
        ) : (
          <EmptyState title="No active tasks" description="No tasks currently in progress for this team" />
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
  memberCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
