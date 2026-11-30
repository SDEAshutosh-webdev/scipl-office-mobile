import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DashboardLayout } from '@/design-system/layouts/DashboardLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { HorizontalCardList } from '@/design-system/components/HorizontalCardList';
import { Avatar } from '@/design-system/components/Avatar';
import { ErrorState } from '@/design-system/components/ErrorState';
import { QuickActionCard } from '../components/QuickActionCard';
import { DailySummaryRow } from '../components/DailySummaryRow';
import { DivisionCard } from '../components/DivisionCard';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { useDashboardHomeQuery } from '../hooks/useDashboard';
import { useDashboardFilterStore } from '../stores/dashboardFilter.store';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskItem, DivisionItem, EmployeeItem } from '@/contracts/models';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useVoiceRecording } from '@/engines/voice/useVoiceRecording';

export interface HomeScreenProps {
  onNavigateAssign: () => void;
  onNavigateTasks: (tab?: 'all' | 'assignedByMe' | 'assignedToMe') => void;
  onSelectTask: (taskId: string) => void;
  onSelectDivision: (divisionId: string) => void;
  onSelectEmployee?: (employeeId: string) => void;
  onNavigateAttendance: () => void;
  onNavigateNotifications?: () => void;
  onOpenVoiceModal?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateAssign,
  onNavigateTasks,
  onSelectTask,
  onSelectDivision,
  onSelectEmployee,
  onNavigateAttendance,
  onNavigateNotifications,
  onOpenVoiceModal,
}) => {
  const { theme, radius } = useAppTheme();
  const { user, capabilities } = useSessionStore();
  const { unreadCount } = useNotificationStore();
  const { homeSectionOrder } = usePreferencesStore();
  const { toggleRecording } = useVoiceRecording();
  const { period, setPeriod } = useDashboardFilterStore();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: homeData, isLoading, isError, error, refetch } = useDashboardHomeQuery(period as PeriodPreset);

  if (!homeData && isLoading) {
    return (
      <DashboardLayout>
        <AppText variant="body" tone="muted">
          Loading workspace...
        </AppText>
      </DashboardLayout>
    );
  }

  if (isError && !homeData) {
    return (
      <DashboardLayout refreshing={isLoading} onRefresh={refetch}>
        <ErrorState
          title="Unable to load dashboard"
          message={error instanceof Error ? error.message : 'Backend connection failed.'}
          onRetry={refetch}
        />
      </DashboardLayout>
    );
  }

  const kpis = homeData?.taskSummary || {
    total: 0,
    open: 0,
    closed: 0,
    hold: 0,
    reopened: 0,
    completionPercentage: 0,
  };

  const attKpis = homeData?.attendanceSummary || {
    present: 0,
    late: 0,
    absent: 0,
    leave: 0,
    off: 0,
  };

  // Exact single-row sequence: Total | Open | Closed | Hold | Reopen | Done %
  const taskKpiItems: KpiItem[] = [
    { key: 'total', label: 'Total', value: kpis.total, onPress: onNavigateTasks },
    { key: 'open', label: 'Open', value: kpis.open, tone: 'info', onPress: onNavigateTasks },
    { key: 'closed', label: 'Closed', value: kpis.closed, tone: 'success', onPress: onNavigateTasks },
    { key: 'hold', label: 'Hold', value: kpis.hold, tone: 'danger', onPress: onNavigateTasks },
    { key: 'reopen', label: 'Reopen', value: kpis.reopened, tone: 'warning', onPress: onNavigateTasks },
    { key: 'done', label: 'Done %', value: `${kpis.completionPercentage}%`, tone: 'success' },
  ];

  const divisions: DivisionItem[] = homeData?.divisions || [];
  const priorityTasks: TaskItem[] = homeData?.needsAttention || [];
  const recentEmployees: EmployeeItem[] = homeData?.people || [];
  const isExecutiveAssigner = capabilities.includes('tasks.assign_bulk');

  return (
    <DashboardLayout refreshing={isLoading} onRefresh={refetch}>
      {/* 1. Header greeting & active user role */}
      <View style={styles.header}>
        <View>
          <AppText variant="captionMedium" tone="muted">
            SCIPL OFFICE · EXECUTIVE WORKSPACE
          </AppText>
          <AppText variant="h1" weight="700">
            {user?.name || 'Managing Director'}
          </AppText>
        </View>
        <View style={styles.headerRight}>
          {onNavigateNotifications && (
            <Pressable
              onPress={onNavigateNotifications}
              style={[
                styles.bellButton,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              hitSlop={8}
            >
              <AppText variant="h3">🔔</AppText>
              {unreadCount > 0 && (
                <View style={[styles.bellBadge, { backgroundColor: theme.danger }]}>
                  <AppText variant="caption" weight="700" style={{ color: '#FFFFFF', fontSize: 10 }}>
                    {unreadCount}
                  </AppText>
                </View>
              )}
            </Pressable>
          )}
          <View style={[styles.avatarBadge, { backgroundColor: theme.primaryLight }]}>
            <AppText variant="h3">🏢</AppText>
          </View>
        </View>
      </View>

      {/* 2. Unified Quick-action card (Search with mic + Assign & My tasks buttons) */}
      <QuickActionCard
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onMicPress={onOpenVoiceModal ? onOpenVoiceModal : () => { void toggleRecording(); }}
        onAssignPress={onNavigateAssign}
        onMyTasksPress={() =>
          onNavigateTasks(isExecutiveAssigner ? 'assignedByMe' : 'assignedToMe')
        }
        myTasksLabel={isExecutiveAssigner ? 'Assigned by me' : 'Assigned to me'}
        myTasksCount={homeData?.dailySummary?.myActions ?? 0}
      />

      {/* 3. Compact Period Selector */}
      <View style={styles.periodRow}>
        <PeriodSelector selected={period as PeriodPreset} onSelect={setPeriod} />
      </View>

      {/* 4. Clearly labelled Tasks section header + Single-row 6 KPI sequence */}
      <SectionHeader
        title="Tasks Overview"
        actionLabel="View all"
        onAction={onNavigateTasks}
      />
      <KpiStrip items={taskKpiItems} />

      {/* 5. Dynamically ordered secondary sections according to user preferences */}
      {homeSectionOrder.map((sectionKey) => {
        switch (sectionKey) {
          case 'dailySummary':
            return homeData?.dailySummary ? (
              <DailySummaryRow
                key="dailySummary"
                summary={homeData.dailySummary}
                onActionPress={() => onNavigateTasks()}
              />
            ) : null;

          case 'attendance':
            return (
              <React.Fragment key="attendance">
                <SectionHeader
                  title="Today's Attendance"
                  actionLabel="Details"
                  onAction={onNavigateAttendance}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.attendanceCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: radius.md,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  onPress={onNavigateAttendance}
                >
                  <View style={styles.attRow}>
                    <View style={styles.attCol}>
                      <AppText variant="metricSmall" color={theme.success} weight="700">
                        {attKpis.present}
                      </AppText>
                      <AppText variant="caption" tone="muted">Present</AppText>
                    </View>
                    <View style={styles.attCol}>
                      <AppText variant="metricSmall" color={theme.warning} weight="700">
                        {attKpis.late}
                      </AppText>
                      <AppText variant="caption" tone="muted">Late</AppText>
                    </View>
                    <View style={styles.attCol}>
                      <AppText variant="metricSmall" color={theme.danger} weight="700">
                        {attKpis.absent}
                      </AppText>
                      <AppText variant="caption" tone="muted">Absent</AppText>
                    </View>
                    <View style={styles.attCol}>
                      <AppText variant="metricSmall" color={theme.info} weight="700">
                        {attKpis.leave}
                      </AppText>
                      <AppText variant="caption" tone="muted">On Leave</AppText>
                    </View>
                  </View>
                </Pressable>
              </React.Fragment>
            );

          case 'needsAttention':
            return priorityTasks.length > 0 ? (
              <React.Fragment key="needsAttention">
                <SectionHeader
                  title="Needs Attention"
                  count={priorityTasks.length}
                  actionLabel="View all"
                  onAction={() => onNavigateTasks()}
                />
                {priorityTasks.map((t) => (
                  <TaskCard key={t.id} task={t} onPress={() => onSelectTask(t.id)} />
                ))}
              </React.Fragment>
            ) : null;

          case 'divisions':
            return (
              <React.Fragment key="divisions">
                <SectionHeader
                  title="Divisions"
                  count={divisions.length}
                  actionLabel="View all"
                  onAction={() => divisions[0] && onSelectDivision(divisions[0].id)}
                />
                <HorizontalCardList
                  data={divisions}
                  keyExtractor={(item) => item.id}
                  renderItem={(item) => (
                    <DivisionCard division={item} onPress={() => onSelectDivision(item.id)} />
                  )}
                />
              </React.Fragment>
            );

          case 'peopleRail':
            return recentEmployees.length > 0 ? (
              <React.Fragment key="peopleRail">
                <SectionHeader title="Key Personnel" count={recentEmployees.length} />
                <HorizontalCardList
                  data={recentEmployees}
                  keyExtractor={(item) => item.id}
                  renderItem={(item) => (
                    <Pressable
                      style={[
                        styles.personCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          borderRadius: radius.md,
                        },
                      ]}
                      onPress={() => onSelectEmployee && onSelectEmployee(item.id)}
                    >
                      <Avatar name={item.name} size={42} />
                      <AppText variant="captionMedium" weight="700" numberOfLines={1}>
                        {item.name}
                      </AppText>
                      <AppText variant="caption" tone="muted" numberOfLines={1}>
                        {item.designation}
                      </AppText>
                    </Pressable>
                  )}
                />
              </React.Fragment>
            ) : null;

          default:
            return null;
        }
      })}
    </DashboardLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  avatarBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodRow: {
    marginTop: 10,
    marginBottom: 4,
  },
  attendanceCard: {
    padding: 12,
    borderWidth: 1,
  },
  attRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  attCol: {
    alignItems: 'center',
  },
  personCard: {
    width: 120,
    padding: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
});
