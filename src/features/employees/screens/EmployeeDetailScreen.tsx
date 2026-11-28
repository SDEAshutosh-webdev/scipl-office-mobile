import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useEmployeeDetailQuery } from '../hooks/useEmployees';
import { useTasksQuery } from '@/features/tasks/hooks/useTasks';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { TaskSummaryCard } from '@/features/tasks/components/TaskSummaryCard';
import { EmptyState } from '@/design-system/components/EmptyState';
import { TaskItem } from '@/contracts/models';

export const EmployeeDetailScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const employeeId = route.params?.employeeId;

  const { data: employee, isLoading } = useEmployeeDetailQuery(employeeId);
  const { data: tasks } = useTasksQuery({ assignedToId: employeeId });

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  if (!employee) {
    return <EmptyState title="Employee not found" description="The requested profile does not exist" />;
  }

  const total = (tasks?.length || 0) + employee.closedTasksCount;
  const closed = employee.closedTasksCount;
  const open = tasks?.filter((t) => t.status !== 'Closed').length || employee.openTasksCount;
  const hold = tasks?.filter((t) => t.status === 'Hold').length || 0;
  const reopened = tasks?.filter((t) => t.status === 'Reopened').length || 0;
  const donePercent = total > 0 ? Math.round((closed / total) * 100) : 0;

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header Profile Card */}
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
        <View style={styles.profileHeader}>
          <View style={[styles.largeAvatar, { backgroundColor: theme.primary + '25' }]}>
            <AppText variant="h2" tone="primary" weight="700">
              {employee.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </AppText>
          </View>
          <View style={styles.profileMeta}>
            <AppText variant="h3" weight="700">
              {employee.name}
            </AppText>
            <AppText variant="body" tone="secondary">
              {employee.designation} • {employee.employeeCode}
            </AppText>
            <View style={styles.badgeRow}>
              <Badge
                label={employee.todayAttendance}
                tone={employee.todayAttendance === 'Present' ? 'success' : 'warning'}
                size="sm"
              />
              <Badge label={employee.divisionName} tone="default" size="sm" />
            </View>
          </View>
        </View>

        <View style={styles.actionBtnRow}>
          <AppButton
            label="Assign Task"
            onPress={() => navigation.navigate('AssignTask', { recipientId: employee.id })}
            variant="primary"
            style={{ flex: 1 }}
          />
        </View>
      </View>

      {/* Strict 6-metric KPI sequence: Total | Open | Closed | Hold | Reopen | Done % */}
      <View style={styles.kpiContainer}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Workload & Performance KPIs
        </AppText>
        <View
          style={[
            styles.kpiCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.kpiStrip}>
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Total</AppText>
              <AppText variant="title" weight="700">{total}</AppText>
            </View>
            <View style={[styles.kpiDivider, { backgroundColor: theme.border }]} />
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Open</AppText>
              <AppText variant="title" tone="warning" weight="700">{open}</AppText>
            </View>
            <View style={[styles.kpiDivider, { backgroundColor: theme.border }]} />
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Closed</AppText>
              <AppText variant="title" tone="success" weight="700">{closed}</AppText>
            </View>
            <View style={[styles.kpiDivider, { backgroundColor: theme.border }]} />
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Hold</AppText>
              <AppText variant="title" tone="danger" weight="700">{hold}</AppText>
            </View>
            <View style={[styles.kpiDivider, { backgroundColor: theme.border }]} />
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Reopen</AppText>
              <AppText variant="title" tone="secondary" weight="700">{reopened}</AppText>
            </View>
            <View style={[styles.kpiDivider, { backgroundColor: theme.border }]} />
            <View style={styles.kpiItem}>
              <AppText variant="caption" tone="muted">Done %</AppText>
              <AppText variant="title" tone="primary" weight="700">{donePercent}%</AppText>
            </View>
          </View>
        </View>
      </View>

      {/* Organization Details */}
      <View style={styles.infoSection}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Organisation Hierarchy
        </AppText>
        <View
          style={[
            styles.detailsCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.detailRow}>
            <AppIcon name="Briefcase" size={18} color={theme.textMuted} />
            <View style={styles.detailCol}>
              <AppText variant="caption" tone="muted">Division</AppText>
              <AppText variant="body" weight="600">
                {employee.divisionName}
              </AppText>
            </View>
          </View>
          {employee.teamName && (
            <View style={styles.detailRow}>
              <AppIcon name="Users" size={18} color={theme.textMuted} />
              <View style={styles.detailCol}>
                <AppText variant="caption" tone="muted">Team</AppText>
                <AppText variant="body" weight="600">
                  {employee.teamName}
                </AppText>
              </View>
            </View>
          )}
          {employee.phone && (
            <View style={styles.detailRow}>
              <AppIcon name="Phone" size={18} color={theme.textMuted} />
              <View style={styles.detailCol}>
                <AppText variant="caption" tone="muted">Phone</AppText>
                <AppText variant="body" weight="600">
                  {employee.phone}
                </AppText>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Active Tasks Assigned to Employee */}
      <View style={styles.tasksSection}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Active Tasks ({tasks?.length || 0})
        </AppText>
        {tasks && tasks.length > 0 ? (
          tasks.map((task: TaskItem) => (
            <Pressable
              key={task.id}
              onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
              style={{ marginBottom: 10 }}
            >
              <TaskSummaryCard task={task} />
            </Pressable>
          ))
        ) : (
          <EmptyState title="No active tasks" description="This employee has no pending tasks assigned" />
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
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  largeAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileMeta: {
    flex: 1,
    marginLeft: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  actionBtnRow: {
    flexDirection: 'row',
    marginTop: 16,
  },
  kpiContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  kpiCard: {
    padding: 12,
    borderWidth: 1,
  },
  kpiStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiItem: {
    alignItems: 'center',
    flex: 1,
  },
  kpiDivider: {
    width: 1,
    height: 24,
  },
  infoSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  detailsCard: {
    padding: 14,
    gap: 12,
    borderWidth: 1,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  detailCol: {
    flex: 1,
  },
  tasksSection: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
