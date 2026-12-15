import React, { useMemo } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { mapWorkItemListToTaskItem } from '@/contracts/workItems';
import { Avatar } from '@/design-system/components/Avatar';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon, type IconName } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { QuickActionTaskList } from '@/features/tasks/components/QuickActionTaskList';
import { useCanCreateTask } from '@/features/tasks/hooks/useTaskRbacGuard';
import { useInfiniteWorkItemsQuery } from '@/features/tasks/hooks/useWorkItems';
import { useTranslation } from '@/i18n';
import { useEmployeeDetailQuery } from '../hooks/useEmployees';

export const EmployeeDetailScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const employeeId: string | undefined = route.params?.employeeId;
  const employeeCode: string | undefined = route.params?.employeeCode;
  const canAssign = useCanCreateTask();
  const canViewTasks = useSessionStore((s) => s.canSee)('tasks.read');

  const { data: employee, isLoading, isError, error, refetch } = useEmployeeDetailQuery(
    employeeId,
    employeeCode
  );
  const tasksQuery = useInfiniteWorkItemsQuery(
    { assigneeUserId: Number(employeeId) },
    20,
    canViewTasks && Boolean(employee)
  );
  const tasks = useMemo(
    () => tasksQuery.data?.pages.flatMap((page) => page.map(mapWorkItemListToTaskItem)) ?? [],
    [tasksQuery.data?.pages]
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }
  if (isError) {
    return <ErrorState title={t('org.unableToLoadEmployees')} error={error} onRetry={refetch} />;
  }
  if (!employee) {
    return (
      <EmptyState
        title={t('org.employeeNotFound')}
        // The server has no get-employee-by-id API, so links without a code cannot be resolved.
        description={employeeCode ? t('org.employeeNotFoundDesc') : t('org.viewProfileHint')}
      />
    );
  }

  const cardStyle = [
    styles.card,
    { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
  ];
  const details: Array<{ icon: IconName; label: string; value?: string }> = [
    { icon: 'Briefcase', label: t('org.division'), value: employee.divisionName },
    { icon: 'Phone', label: t('org.phone'), value: employee.phone },
    { icon: 'Mail', label: t('org.email'), value: employee.email },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <View style={cardStyle}>
        <View style={styles.row}>
          <Avatar name={employee.name} size={60} />
          <View style={styles.flex}>
            <AppText variant="h3" weight="700">{employee.name}</AppText>
            <AppText variant="body" tone="secondary">
              {employee.designation} • {employee.employeeCode}
            </AppText>
          </View>
        </View>
        {canAssign ? (
          <AppButton
            label={t('tasks.assignTask')}
            onPress={() => navigation.navigate('AssignTask', { recipientId: employee.id })}
          />
        ) : null}
      </View>

      <AppText variant="label" weight="700">{t('org.hierarchy')}</AppText>
      <View style={cardStyle}>
        {details
          .filter((d) => d.value)
          .map((d) => (
            <View key={d.label} style={styles.row}>
              <AppIcon name={d.icon} size={18} color={theme.textMuted} />
              <View style={styles.flex}>
                <AppText variant="caption" tone="muted">{d.label}</AppText>
                <AppText variant="body" weight="600">{d.value}</AppText>
              </View>
            </View>
          ))}
      </View>

      {canViewTasks ? (
        <>
          <AppText variant="label" weight="700">{t('org.assignedTasks')}</AppText>
          {tasksQuery.isError ? (
            <ErrorState
              title={t('tasks.unableToLoad')}
              error={tasksQuery.error}
              onRetry={tasksQuery.refetch}
            />
          ) : tasksQuery.isLoading ? (
            <ActivityIndicator color={theme.primary} />
          ) : tasks.length === 0 ? (
            <AppText variant="caption" tone="muted">{t('org.noAssignedTasks')}</AppText>
          ) : (
            <QuickActionTaskList
              tasks={tasks}
              showAssignee={false}
              onSelectTask={(taskId) => navigation.navigate('TasksTab', { screen: 'TaskDetail', params: { taskId } })}
            />
          )}
          {tasksQuery.hasNextPage ? (
            <AppButton
              label={t('nav.more')}
              variant="secondary"
              size="sm"
              disabled={tasksQuery.isFetchingNextPage}
              onPress={() => void tasksQuery.fetchNextPage()}
            />
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  card: { padding: 16, borderWidth: 1, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
