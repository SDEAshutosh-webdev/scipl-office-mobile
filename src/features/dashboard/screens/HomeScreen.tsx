import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from '@/i18n';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DashboardLayout } from '@/design-system/layouts/DashboardLayout';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { PeriodPreset } from '@/design-system/components/PeriodSelector';
import { Avatar } from '@/design-system/components/Avatar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { HomeEmployeeExperience } from '../components/HomeEmployeeExperience';
import { HomeExecutiveWorkspace } from '../components/HomeExecutiveWorkspace';
import { useReviewQueueSummaryQuery } from '@/features/tasks/hooks/useTasks';
import { useDashboardHomeQuery, useDashboardInsightsQuery } from '../hooks/useDashboard';
import { useDashboardFilterStore } from '../stores/dashboardFilter.store';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { TaskItem, DivisionItem, EmployeeItem, TaskStatus } from '@/contracts/models';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { useVoiceRecording } from '@/engines/voice/useVoiceRecording';

export interface HomeTasksNavParams {
  tab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
  statusFilter?: TaskStatus | 'open' | 'all';
  divisionId?: string | null;
  period?: string;
}

export interface HomeAttendanceNavParams {
  period?: string;
  divisionId?: string | null;
  statusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
}

export interface HomeScreenProps {
  onNavigateAssign: (recipientId?: string) => void;
  onNavigateTasks: (params?: HomeTasksNavParams) => void;
  onSelectTask: (taskId: string) => void;
  onSelectDivision: (divisionId: string) => void;
  onSelectEmployee?: (employeeId: string) => void;
  onNavigateDirectory?: () => void;
  onNavigateAttendance: (params?: HomeAttendanceNavParams) => void;
  onNavigateNotifications?: () => void;
  onNavigateProfile?: () => void;
  onOpenVoiceModal?: () => void;
}

const formatNullableCount = (value: number | null | undefined): string =>
  value === null || value === undefined || Number.isNaN(value) ? '—' : String(value);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigateAssign,
  onNavigateTasks,
  onSelectTask,
  onSelectDivision,
  onSelectEmployee,
  onNavigateDirectory,
  onNavigateAttendance,
  onNavigateNotifications,
  onNavigateProfile,
  onOpenVoiceModal,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { user, organisationId, canSee, canAccess } = useSessionStore();
  const { unreadCount } = useNotificationStore();
  const { isOnline } = useSyncStore();
  const { toggleRecording, recorder } = useVoiceRecording();
  const voiceStatus = recorder.state;
  const voiceError = recorder.error;
  const {
    period,
    setPeriod,
    divisionId,
    setDivisionId,
    departmentId,
    teamId,
    projectId,
  } = useDashboardFilterStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const isExecutive =
    canAccess('dashboard.view', 'organisation', organisationId, organisationId) ||
    canAccess('divisions.view', 'organisation', organisationId, organisationId);
  const canAssign = canSee('tasks.assign');
  const canViewDivisions = canSee('divisions.view');
  const canViewAttendance = canSee('attendance.view') || canSee('attendance.read_scope');
  const canViewPeople = canSee('employees.read') || canSee('employees.view');
  const canReviewWorkload =
    canSee('tasks.review') || canSee('tasks.qa') || canSee('tasks.approve');
  const canViewInsights =
    canSee('ai.insights.view') ||
    canAccess('dashboard.view', 'organisation', organisationId, organisationId);

  const {
    data: homeData,
    isLoading,
    isError,
    error,
    refetch,
  } = useDashboardHomeQuery(period as PeriodPreset, {
    divisionId,
    departmentId,
    teamId,
    projectId,
  });

  const { data: insightsData } = useDashboardInsightsQuery(
    period as PeriodPreset,
    divisionId,
    Boolean(homeData) && canViewInsights
  );

  const { data: reviewQueueSummary } = useReviewQueueSummaryQuery(
    { divisionId: divisionId || undefined },
    canReviewWorkload
  );

  const todayFormatted = useMemo(() => {
    try {
      const locale = language === 'mr' ? 'mr-IN-u-nu-latn' : 'en-IN';
      return new Date().toLocaleDateString(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return t('common.today');
    }
  }, [language, t]);

  const scopedDivisions = useMemo(() => {
    const allDivisions: DivisionItem[] = homeData?.divisions || [];
    return isExecutive
      ? allDivisions
      : allDivisions.filter(
          (d) =>
            canAccess('divisions.view', 'division', d.id, organisationId) ||
            canAccess('dashboard.view', 'division', d.id, organisationId)
        );
  }, [canAccess, homeData?.divisions, isExecutive, organisationId]);

  useEffect(() => {
    if (divisionId && homeData && !scopedDivisions.some((d) => d.id === divisionId)) {
      setDivisionId(null);
    }
  }, [divisionId, homeData, scopedDivisions, setDivisionId]);

  const handleMicPress = async () => {
    if (onOpenVoiceModal) {
      onOpenVoiceModal();
      return;
    }
    const result = await toggleRecording();
    if (!result) {
      setVoiceFeedback(
        voiceError ||
          'Voice transcription is unavailable on this device. Please type a name or initials manually.'
      );
      return;
    }
    if (voiceStatus === 'recording') {
      setVoiceFeedback(
        'Audio recorded. Speech-to-text is not configured; please type a name manually.'
      );
    } else {
      setVoiceFeedback(null);
    }
  };

  if (!homeData && isLoading) {
    return (
      <DashboardLayout>
        <View style={styles.skeletonGroup}>
          <Skeleton height={56} radius="md" />
          <Skeleton height={150} radius="hero" />
          <Skeleton height={116} radius="card" />
          <Skeleton height={140} radius="card" />
        </View>
      </DashboardLayout>
    );
  }

  if (isError && !homeData) {
    return (
      <DashboardLayout refreshing={isLoading} onRefresh={refetch}>
        <ErrorState
          title={t('home.dashboardErrorTitle')}
          message={getLocalizedErrorMessage(error, language)}
          onRetry={refetch}
        />
      </DashboardLayout>
    );
  }

  const attKpis = homeData?.attendanceSummary;

  const activeDivisionId =
    divisionId && scopedDivisions.some((d) => d.id === divisionId) ? divisionId : null;
  const visibleDivisions = activeDivisionId
    ? scopedDivisions.filter((d) => d.id === activeDivisionId)
    : scopedDivisions;

  const needsAttentionList = homeData?.needsAttention ?? null;
  const priorityTasks: TaskItem[] = needsAttentionList ?? [];
  const recentEmployees: EmployeeItem[] = canViewPeople ? homeData?.people ?? [] : [];
  const hasUnsupportedHomeFilter = Boolean(departmentId || teamId || projectId);

  const workforce = homeData?.workforceSummary;
  const workforceStats = {
    projects: formatNullableCount(workforce?.totalProjects),
    staff: formatNullableCount(workforce?.totalStaff),
    extra: formatNullableCount(workforce?.extraEmployees),
    unutilised: formatNullableCount(workforce?.unutilisedStaff),
  };

  return (
    <DashboardLayout refreshing={isLoading} onRefresh={refetch}>
      {!isOnline ? (
        <View
          style={[
            styles.offlineBanner,
            { backgroundColor: theme.warningLight, borderRadius: radius.sm },
          ]}
          accessibilityRole="alert"
        >
          <AppText variant="captionMedium" color={theme.warning} weight="700">
            {t('home.offlineBanner')}
          </AppText>
        </View>
      ) : null}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <AppText variant="captionMedium" tone="muted">
            {todayFormatted} · {user?.name || t('home.greeting')}
          </AppText>
          <AppText variant="h1" weight="500" numberOfLines={1}>
            {isExecutive ? t('home.directorsView') : t('home.myWorkspace')}
          </AppText>
        </View>
        <View style={styles.headerRight}>
          {onNavigateNotifications ? (
            <Pressable
              onPress={onNavigateNotifications}
              style={[
                styles.bellButton,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Notifications, ${unreadCount} unread`}
            >
              <AppIcon name="Bell" size={18} color={theme.textSecondary} />
              {unreadCount > 0 ? (
                <View style={[styles.bellBadge, { backgroundColor: theme.danger }]}>
                  <AppText variant="caption" weight="600" style={{ color: '#FFFFFF', fontSize: 10 }}>
                    {unreadCount}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          ) : null}
          <Pressable
            onPress={onNavigateProfile}
            disabled={!onNavigateProfile}
            accessibilityRole={onNavigateProfile ? 'button' : 'image'}
            accessibilityLabel={user?.name ? `${user.name} profile` : 'Employee profile'}
          >
            <Avatar name={user?.name || 'SC'} size={44} />
          </Pressable>
        </View>
      </View>

      {hasUnsupportedHomeFilter ? (
        <AppText variant="caption" tone="muted" style={{ marginBottom: 8 }}>
          {t('home.unsupportedFiltersNotice')}
        </AppText>
      ) : null}

      {!isExecutive ? (
        <HomeEmployeeExperience
          homeData={homeData}
          canAssign={canAssign}
          canViewAttendance={canViewAttendance}
          onNavigateTasks={onNavigateTasks}
          onNavigateAssign={() => onNavigateAssign()}
          onNavigateAttendance={() => onNavigateAttendance({ period, divisionId: activeDivisionId })}
          onSelectTask={onSelectTask}
        >
          {needsAttentionList === null ? (
            <EmptyState
              title={t('home.needsAttentionUnavailableTitle')}
              description={t('home.needsAttentionUnavailableDesc')}
            />
          ) : (
            <EmptyState
              title={t('home.allCaughtUpTitle')}
              description={t('home.allCaughtUpDesc')}
            />
          )}
        </HomeEmployeeExperience>
      ) : null}

      {isExecutive ? (
        <HomeExecutiveWorkspace
          homeData={homeData}
          insightsData={insightsData}
          period={period as PeriodPreset}
          onSelectPeriod={setPeriod}
          scopedDivisions={scopedDivisions}
          visibleDivisions={visibleDivisions}
          activeDivisionId={activeDivisionId}
          onSelectDivision={setDivisionId}
          onOpenDivision={onSelectDivision}
          priorityTasks={priorityTasks}
          needsAttentionList={needsAttentionList}
          recentEmployees={recentEmployees}
          workforceStats={workforceStats}
          attKpis={attKpis ?? undefined}
          reviewPendingCount={reviewQueueSummary?.totalPending ?? 0}
          canAssign={canAssign}
          canViewDivisions={canViewDivisions}
          canViewAttendance={canViewAttendance}
          canReviewWorkload={canReviewWorkload}
          canViewInsights={canViewInsights}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onMicPress={() => {
            void handleMicPress();
          }}
          isRecording={voiceStatus === 'recording'}
          voiceFeedback={voiceFeedback || voiceError || null}
          onNavigateAssign={onNavigateAssign}
          onNavigateTasks={onNavigateTasks}
          onSelectTask={onSelectTask}
          onSelectEmployee={onSelectEmployee}
          onNavigateDirectory={onNavigateDirectory}
          onNavigateAttendance={onNavigateAttendance}
        />
      ) : null}
    </DashboardLayout>
  );
};

const styles = StyleSheet.create({
  skeletonGroup: {
    gap: 12,
    paddingTop: 8,
  },
  offlineBanner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  scopeNote: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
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
  filterSection: {
    marginTop: 10,
    gap: 6,
  },
  workforceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 8,
    marginBottom: 4,
  },
  workforceCell: {
    alignItems: 'center',
    flex: 1,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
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
  divisionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  divisionGridItem: {
    width: '50%',
    paddingHorizontal: 5,
    marginBottom: 10,
  },
  departmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  personCard: {
    width: 124,
    padding: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  floatingBarSpacer: {
    height: 84,
  },
});
