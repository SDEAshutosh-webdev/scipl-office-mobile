import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { i18n } from '@/i18n';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DashboardLayout } from '@/design-system/layouts/DashboardLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { FilterChips, FilterChipOption } from '@/design-system/components/FilterChips';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { HorizontalCardList } from '@/design-system/components/HorizontalCardList';
import { Avatar } from '@/design-system/components/Avatar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { QuickActionCard } from '../components/QuickActionCard';
import { DailySummaryRow } from '../components/DailySummaryRow';
import { DivisionCard } from '../components/DivisionCard';
import { DepartmentSummaryCard } from '../components/DepartmentSummaryCard';
import { OperationalOverviewSection } from '../components/OperationalOverviewSection';
import { AIInsightsCard } from '../components/AIInsightsCard';
import { ExecutiveFinancialSection } from '@/features/finance/components/ExecutiveFinancialCard';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { useReviewQueueSummaryQuery } from '@/features/tasks/hooks/useTasks';
import { useDashboardHomeQuery, useDashboardInsightsQuery } from '../hooks/useDashboard';
import { useDashboardFilterStore } from '../stores/dashboardFilter.store';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { TaskItem, DivisionItem, EmployeeItem, TaskStatus } from '@/contracts/models';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useVoiceRecording } from '@/engines/voice/useVoiceRecording';
import { DevPreviewBanner } from '@/design-system/components/DevPreviewBanner';
import { isDevUiPreviewActive, isPreviewEntityId } from '@/shared/preview/previewFlag';
import type { DevHomePreviewBundle, DepartmentSummaryItem } from '@/shared/preview/devUiPreview.dev';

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
  const { theme, radius, elevation } = useAppTheme();
  const {
    user,
    organisationId,
    sessionSource,
    canSee,
    canAccess,
  } = useSessionStore();
  const { unreadCount } = useNotificationStore();
  const { homeSectionOrder } = usePreferencesStore();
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
    setDepartmentId,
    projectId,
    setProjectId,
  } = useDashboardFilterStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [previewSheet, setPreviewSheet] = useState<{
    title: string;
    subtitle: string;
    details: string[];
  } | null>(null);

  const isExecutive =
    canAccess('dashboard.view', 'organisation', organisationId, organisationId) ||
    canAccess('divisions.view', 'organisation', organisationId, organisationId);
  const canAssign = canSee('tasks.assign');
  const canViewDivisions = canSee('divisions.view');
  const canViewAttendance = canSee('attendance.view') || canSee('attendance.read_scope');
  const canViewPeople = canSee('employees.read') || canSee('employees.view');
  const canReviewWorkload =
    canSee('tasks.review') || canSee('tasks.qa') || canSee('tasks.approve');
  const canViewInsights = canSee('ai.insights.view') || canAccess('dashboard.view', 'organisation', organisationId, organisationId);
  const canViewFinance = canSee('finance.view');

  const previewActive = isDevUiPreviewActive();
  let previewBundle: DevHomePreviewBundle | null = null;
  if (typeof __DEV__ !== 'undefined' && __DEV__ && previewActive) {
    // Loaded strictly in __DEV__ + ENABLE_DEV_UI_PREVIEW=true so Metro/Vite strip it from release bundles
    previewBundle = (require('@/shared/preview/devUiPreview.dev') as { DEV_PREVIEW_BUNDLE: DevHomePreviewBundle })
      .DEV_PREVIEW_BUNDLE;
  }

  const {
    data: remoteHomeData,
    isLoading,
    isError,
    error,
    refetch,
  } = useDashboardHomeQuery(period as PeriodPreset, divisionId, !previewActive);

  const homeData = previewBundle ? previewBundle.dashboard : remoteHomeData;

  const { data: insightsData } = useDashboardInsightsQuery(
    period as PeriodPreset,
    divisionId,
    !previewActive && Boolean(homeData) && canViewInsights
  );

  const { data: reviewQueueSummary } = useReviewQueueSummaryQuery(
    { divisionId: divisionId || undefined },
    canReviewWorkload && !previewActive && sessionSource !== 'dev_mock'
  );

  const todayFormatted = useMemo(() => {
    try {
      const locale = i18n.getLanguage() === 'mr' ? 'mr-IN' : 'en-IN';
      return new Date().toLocaleDateString(locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return i18n.t('common.today') || 'Today';
    }
  }, []);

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
      setVoiceFeedback('Audio recorded. Speech-to-text is not configured; please type a name manually.');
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

  // Exact approved 6-KPI sequence: Total | Open | Closed | Hold | Reopen | Done %
  const taskKpiItems: KpiItem[] = [
    {
      key: 'total',
      label: i18n.t('kpi.total'),
      value: kpis.total,
      onPress: () => onNavigateTasks({ tab: 'all', statusFilter: 'all', divisionId, period }),
    },
    {
      key: 'open',
      label: i18n.t('kpi.open'),
      value: kpis.open,
      tone: 'info',
      onPress: () => onNavigateTasks({ tab: 'all', statusFilter: 'open', divisionId, period }),
    },
    {
      key: 'closed',
      label: i18n.t('kpi.closed'),
      value: kpis.closed,
      tone: 'success',
      onPress: () => onNavigateTasks({ tab: 'all', statusFilter: 'Closed', divisionId, period }),
    },
    {
      key: 'hold',
      label: i18n.t('kpi.hold'),
      value: kpis.hold,
      tone: 'danger',
      onPress: () => onNavigateTasks({ tab: 'all', statusFilter: 'Hold', divisionId, period }),
    },
    {
      key: 'reopen',
      label: i18n.t('kpi.reopen'),
      value: kpis.reopened,
      tone: 'warning',
      onPress: () => onNavigateTasks({ tab: 'all', statusFilter: 'Reopened', divisionId, period }),
    },
    { key: 'done', label: i18n.t('kpi.donePct'), value: `${kpis.completionPercentage}%`, tone: 'accent' },
  ];

  const activeDivisionId =
    divisionId && scopedDivisions.some((d) => d.id === divisionId) ? divisionId : null;
  const visibleDivisions = activeDivisionId
    ? scopedDivisions.filter((d) => d.id === activeDivisionId)
    : scopedDivisions;

  const divisionFilterOptions: FilterChipOption[] = [
    { key: 'all', label: i18n.t('home.allDivisions'), count: scopedDivisions.length },
    ...scopedDivisions.map((d) => ({
      key: d.id,
      label: d.code || d.name,
      count: d.taskKpis.open,
    })),
  ];

  const priorityTasks: TaskItem[] = (homeData?.needsAttention || []).filter(
    (t) => (!activeDivisionId || t.divisionId === activeDivisionId) && (!projectId || t.projectId === projectId)
  );
  const recentEmployees: EmployeeItem[] = canViewPeople ? homeData?.people || [] : [];
  const projects = (homeData?.projects || []).filter(
    (p) => !activeDivisionId || p.divisionId === activeDivisionId
  );
  const teams = (homeData?.teams || []).filter(
    (t) => !activeDivisionId || t.divisionId === activeDivisionId
  );
  const performerCategories = homeData?.performerCategories || [];

  const departments: DepartmentSummaryItem[] = previewBundle
    ? previewBundle.departments
    : [
        { id: 'dept-site', code: 'SITE', name: 'Site Department', leadName: 'Backend pending', activeProjects: 0, staffCount: 0, openTasks: 0, overdueTasks: 0, completionPct: 0, statusLabel: 'Watch' },
        { id: 'dept-gis', code: 'GIS', name: 'GIS Department', leadName: 'Backend pending', activeProjects: 0, staffCount: 0, openTasks: 0, overdueTasks: 0, completionPct: 0, statusLabel: 'Watch' },
        { id: 'dept-hr', code: 'HR', name: 'HR Department', leadName: 'Backend pending', activeProjects: 0, staffCount: 0, openTasks: 0, overdueTasks: 0, completionPct: 0, statusLabel: 'Watch' },
        { id: 'dept-it', code: 'IT', name: 'IT Department', leadName: 'Backend pending', activeProjects: 0, staffCount: 0, openTasks: 0, overdueTasks: 0, completionPct: 0, statusLabel: 'Watch' },
      ];
  const visibleDepartments = departmentId
    ? departments.filter((d) => d.id === departmentId || d.code === departmentId)
    : departments;

  const departmentFilterOptions: FilterChipOption[] = [
    { key: 'all', label: 'All Depts' },
    { key: 'SITE', label: 'Site' },
    { key: 'GIS', label: 'GIS' },
    { key: 'HR', label: 'HR' },
    { key: 'IT', label: 'IT' },
  ];

  const projectFilterOptions: FilterChipOption[] = [
    { key: 'all', label: 'All Projects', count: projects.length },
    ...projects.map((p) => ({ key: p.id, label: p.name })),
  ];

  const openPreviewOrNavigateDivision = (div: DivisionItem) => {
    if (previewActive || isPreviewEntityId(div.id)) {
      setPreviewSheet({
        title: `${div.name} (${div.code})`,
        subtitle: `Divisional Manager: ${div.leader.name} · ${div.peopleCount} staff`,
        details: [
          `Completion: ${div.taskKpis.completionPercentage}%`,
          `Tasks: ${div.taskKpis.total} total · ${div.taskKpis.open} open · ${div.taskKpis.closed} closed · ${div.taskKpis.hold} hold`,
          `Attendance: ${div.attendanceKpis.present}/${div.attendanceKpis.uniqueEmployeeCount} present`,
          'Presentation-only preview — real division drill-down disabled for synthetic IDs.',
        ],
      });
      return;
    }
    onSelectDivision(div.id);
  };

  const openPreviewOrNavigateTask = (task: TaskItem) => {
    if (previewActive || isPreviewEntityId(task.id)) {
      setPreviewSheet({
        title: task.title,
        subtitle: `${task.priority} · ${task.status} · ${task.assignedTo.name}`,
        details: [
          task.description,
          `Division: ${task.divisionName || '—'} · Progress: ${task.progressPercentage}%`,
          'Presentation-only preview — real mutations and task detail fetch disabled.',
        ],
      });
      return;
    }
    onSelectTask(task.id);
  };

  const openPreviewOrNavigateEmployee = (emp: EmployeeItem) => {
    if (previewActive || isPreviewEntityId(emp.id)) {
      setPreviewSheet({
        title: emp.name,
        subtitle: `${emp.designation} · ${emp.divisionName}`,
        details: [
          `Code: ${emp.employeeCode} · Attendance: ${emp.todayAttendance || 'Unknown'}`,
          `Open tasks: ${emp.openTasksCount} · Closed: ${emp.closedTasksCount}`,
          'Presentation-only preview — real employee fetch disabled.',
        ],
      });
      return;
    }
    onSelectEmployee?.(emp.id);
  };

  const workforceStats = previewBundle
    ? {
        projects: String(previewBundle.workforce.totalProjects),
        staff: String(previewBundle.workforce.totalStaff),
        extra: String(previewBundle.workforce.extraEmployees),
        unutilised: String(previewBundle.workforce.unutilisedStaff),
      }
    : {
        projects: homeData ? String(homeData.projects.length) : '—',
        staff: homeData?.attendanceSummary?.uniqueEmployeeCount
          ? String(homeData.attendanceSummary.uniqueEmployeeCount)
          : '—',
        extra: '—',
        unutilised: '—',
      };

  return (
    <DashboardLayout refreshing={isLoading} onRefresh={refetch}>
      {previewActive ? <DevPreviewBanner /> : null}
      {/* Offline banner */}
      {!isOnline ? (
        <View
          style={[
            styles.offlineBanner,
            { backgroundColor: theme.warningLight, borderRadius: radius.sm },
          ]}
          accessibilityRole="alert"
        >
          <AppText variant="captionMedium" color={theme.warning} weight="700">
            {i18n.t('home.offlineBanner')}
          </AppText>
        </View>
      ) : null}

      {/* D1. Executive Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <AppText variant="captionMedium" tone="muted">
            {todayFormatted} · {user?.name || i18n.t('home.greeting')}
          </AppText>
          <AppText variant="h1" weight="700" numberOfLines={1}>
            {isExecutive
              ? i18n.t('home.directorsView')
              : i18n.t('home.myWorkspace')}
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
              <AppText variant="h3">🔔</AppText>
              {unreadCount > 0 ? (
                <View style={[styles.bellBadge, { backgroundColor: theme.danger }]}>
                  <AppText variant="caption" weight="700" style={{ color: '#FFFFFF', fontSize: 10 }}>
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
            <Avatar name={user?.name || 'MD'} size={44} />
          </Pressable>
        </View>
      </View>

      {!isExecutive ? (
        <View
          style={[
            styles.scopeNote,
            { backgroundColor: theme.infoLight, borderRadius: radius.sm },
          ]}
        >
          <AppText variant="captionMedium" color={theme.info} weight="600">
            {i18n.t('home.restrictedScope')}
          </AppText>
        </View>
      ) : null}

      {/* D2. Unified Task Assignment Card */}
      <QuickActionCard
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onMicPress={() => {
          void handleMicPress();
        }}
        isRecording={voiceStatus === 'recording'}
        voiceFeedback={voiceFeedback || voiceError}
        onAssignPress={(recipientId) => onNavigateAssign(recipientId)}
        onMyTasksPress={() =>
          onNavigateTasks({
            tab: isExecutive ? 'assignedByMe' : 'assignedToMe',
            divisionId: activeDivisionId,
            period,
          })
        }
        onSelectEmployee={(empId) => {
          const found = recentEmployees.find((e) => e.id === empId);
          if (found) {
            openPreviewOrNavigateEmployee(found);
          } else if (!previewActive && !isPreviewEntityId(empId)) {
            onSelectEmployee?.(empId);
          }
        }}
        onOpenDirectory={onNavigateDirectory}
        employees={recentEmployees}
        canAssign={canAssign}
        assignLabel={i18n.t('home.assignTask')}
        myTasksLabel={
          isExecutive
            ? i18n.t('home.assignedByMe')
            : i18n.t('home.assignedToMe')
        }
        myTasksCount={homeData?.dailySummary?.myActions ?? 0}
        searchPlaceholder={i18n.t('home.searchEmployeePlaceholder')}
      />

      {/* D1. Period, Division, Department & Project Presentation Filters */}
      <View style={styles.filterSection}>
        <PeriodSelector selected={period as PeriodPreset} onSelect={setPeriod} />
        {canViewDivisions && scopedDivisions.length > 0 ? (
          <FilterChips
            options={divisionFilterOptions}
            selectedKey={activeDivisionId ?? 'all'}
            onSelect={(key) => setDivisionId(key === 'all' ? null : key)}
            accessibilityLabel="Division filter"
          />
        ) : null}
        <FilterChips
          options={departmentFilterOptions}
          selectedKey={departmentId ?? 'all'}
          onSelect={(key) => setDepartmentId(key === 'all' ? null : key)}
          accessibilityLabel="Department filter"
        />
        {projects.length > 0 ? (
          <FilterChips
            options={projectFilterOptions}
            selectedKey={projectId ?? 'all'}
            onSelect={(key) => setProjectId(key === 'all' ? null : key)}
            accessibilityLabel="Project filter"
          />
        ) : null}
      </View>

      {/* Executive Workforce Overview Strip */}
      <View
        style={[
          styles.workforceCard,
          elevation.card,
          { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.card },
        ]}
      >
        <View style={styles.workforceCell}>
          <AppText variant="metricSmall" weight="700" color={theme.text} style={styles.tabular}>
            {workforceStats.projects}
          </AppText>
          <AppText variant="caption" tone="muted">Projects</AppText>
        </View>
        <View style={styles.workforceCell}>
          <AppText variant="metricSmall" weight="700" color={theme.text} style={styles.tabular}>
            {workforceStats.staff}
          </AppText>
          <AppText variant="caption" tone="muted">Total Staff</AppText>
        </View>
        <View style={styles.workforceCell}>
          <AppText variant="metricSmall" weight="700" color={theme.warning} style={styles.tabular}>
            {workforceStats.extra}
          </AppText>
          <AppText variant="caption" tone="muted">Extra</AppText>
        </View>
        <View style={styles.workforceCell}>
          <AppText variant="metricSmall" weight="700" color={theme.danger} style={styles.tabular}>
            {workforceStats.unutilised}
          </AppText>
          <AppText variant="caption" tone="muted">Unutilised</AppText>
        </View>
      </View>

      {/* D3. Operational KPI Section (Exact 6-KPI order) */}
      <SectionHeader
        title={i18n.t('home.tasksOverview')}
        actionLabel={i18n.t('common.viewAll')}
        onAction={() => onNavigateTasks({ tab: 'all', statusFilter: 'all', divisionId: activeDivisionId, period })}
      />
      <KpiStrip items={taskKpiItems} variant="grid" />

      {canReviewWorkload && (reviewQueueSummary?.totalPending ?? 0) > 0 ? (
        <Pressable
          testID="home-review-workload-banner"
          accessibilityRole="button"
          onPress={() =>
            onNavigateTasks({ tab: 'reviewQueue', divisionId: activeDivisionId, period })
          }
          style={[
            styles.attendanceCard,
            {
              backgroundColor: theme.accentLight,
              borderColor: theme.accentBorder,
              borderRadius: radius.md,
              marginBottom: 10,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            },
          ]}
        >
          <AppText variant="captionMedium" weight="700" color={theme.accent}>
            Review & Approval Workload
          </AppText>
          <AppText variant="captionMedium" weight="700" color={theme.accent}>
            {reviewQueueSummary?.totalPending ?? 0} awaiting action →
          </AppText>
        </Pressable>
      ) : null}

      {/* D4 & D5. Secondary Operational Sections */}
      {homeSectionOrder.map((sectionKey) => {
        switch (sectionKey) {
          case 'dailySummary':
            return homeData?.dailySummary ? (
              <DailySummaryRow
                key="dailySummary"
                summary={homeData.dailySummary}
                onActionPress={() => onNavigateTasks({ tab: 'all', divisionId: activeDivisionId, period })}
              />
            ) : null;

          case 'attendance':
            return canViewAttendance ? (
              <React.Fragment key="attendance">
                <SectionHeader
                  title={i18n.t('home.todayAttendance')}
                  actionLabel={i18n.t('common.details')}
                  onAction={() => onNavigateAttendance({ period, divisionId: activeDivisionId })}
                />
                <View
                  style={[
                    styles.attendanceCard,
                    elevation.card,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: radius.card,
                    },
                  ]}
                >
                  <View style={styles.attRow}>
                    <Pressable
                      style={styles.attCol}
                      onPress={() =>
                        onNavigateAttendance({ statusFilter: 'Present', period, divisionId: activeDivisionId })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${i18n.t('attendance.present')}: ${attKpis.present}`}
                    >
                      <AppText variant="metricSmall" color={theme.success} weight="700">
                        {attKpis.present}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {i18n.t('attendance.present')}
                      </AppText>
                    </Pressable>
                    <Pressable
                      style={styles.attCol}
                      onPress={() =>
                        onNavigateAttendance({ statusFilter: 'Late', period, divisionId: activeDivisionId })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${i18n.t('attendance.late')}: ${attKpis.late}`}
                    >
                      <AppText variant="metricSmall" color={theme.warning} weight="700">
                        {attKpis.late}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {i18n.t('attendance.late')}
                      </AppText>
                    </Pressable>
                    <Pressable
                      style={styles.attCol}
                      onPress={() =>
                        onNavigateAttendance({ statusFilter: 'Absent', period, divisionId: activeDivisionId })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${i18n.t('attendance.absent')}: ${attKpis.absent}`}
                    >
                      <AppText variant="metricSmall" color={theme.danger} weight="700">
                        {attKpis.absent}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {i18n.t('attendance.absent')}
                      </AppText>
                    </Pressable>
                    <Pressable
                      style={styles.attCol}
                      onPress={() =>
                        onNavigateAttendance({ statusFilter: 'Leave', period, divisionId: activeDivisionId })
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${i18n.t('attendance.onLeave')}: ${attKpis.leave}`}
                    >
                      <AppText variant="metricSmall" color={theme.info} weight="700">
                        {attKpis.leave}
                      </AppText>
                      <AppText variant="caption" tone="muted">
                        {i18n.t('attendance.onLeave')}
                      </AppText>
                    </Pressable>
                  </View>
                </View>
              </React.Fragment>
            ) : null;

          case 'needsAttention':
            return (
              <React.Fragment key="needsAttention">
                {canViewFinance ? (
                  <ExecutiveFinancialSection
                    scopeType={divisionId ? 'division' : 'organisation'}
                    scopeId={divisionId || organisationId || undefined}
                    period={period}
                    previewData={previewBundle?.finance}
                  />
                ) : null}
                <SectionHeader
                  title={i18n.t('home.needsAttention')}
                  count={priorityTasks.length}
                  actionLabel={i18n.t('common.viewAll')}
                  onAction={() =>
                    onNavigateTasks({
                      tab: 'all',
                      statusFilter: 'all',
                      divisionId: activeDivisionId,
                      period,
                    })
                  }
                />
                {priorityTasks.length > 0 ? (
                  priorityTasks.map((task) => (
                    <TaskCard key={task.id} task={task} onPress={() => openPreviewOrNavigateTask(task)} />
                  ))
                ) : (
                  <EmptyState
                    title="All caught up"
                    description="No urgent tasks require your attention right now."
                  />
                )}
              </React.Fragment>
            );

          case 'divisions':
            return canViewDivisions ? (
              <React.Fragment key="divisions">
                <SectionHeader
                  title={i18n.t('home.divisions')}
                  badgeCount={kpis.open}
                  actionLabel={visibleDivisions[0] ? i18n.t('common.viewAll') : undefined}
                  onAction={
                    visibleDivisions[0] ? () => onSelectDivision(visibleDivisions[0].id) : undefined
                  }
                />
                {visibleDivisions.length > 0 ? (
                  <View style={styles.divisionGrid}>
                    {visibleDivisions.map((div, index) => (
                      <View key={div.id} style={styles.divisionGridItem}>
                        <DivisionCard
                          division={div}
                          tintIndex={index}
                          onPress={() => openPreviewOrNavigateDivision(div)}
                        />
                      </View>
                    ))}
                  </View>
                ) : (
                  <EmptyState
                    title="No divisions visible"
                    description="No divisions match the active filter or role scope."
                  />
                )}

                {/* Site, GIS, HR and IT Department Cards Immediately Below Division Cards */}
                <SectionHeader
                  title="Departments"
                  count={visibleDepartments.length}
                />
                <View style={styles.departmentGrid}>
                  {visibleDepartments.map((dept) => (
                    <DepartmentSummaryCard
                      key={dept.id}
                      code={dept.code}
                      name={dept.name}
                      leadName={dept.leadName}
                      activeProjects={dept.activeProjects}
                      staffCount={dept.staffCount}
                      openTasks={dept.openTasks}
                      overdueTasks={dept.overdueTasks}
                      completionPct={dept.completionPct}
                      statusLabel={dept.statusLabel}
                      onPress={() =>
                        setPreviewSheet({
                          title: `${dept.name} (${dept.code})`,
                          subtitle: previewBundle
                            ? `Lead: ${dept.leadName} · ${dept.staffCount} staff · ${dept.activeProjects} projects`
                            : 'Department metrics unavailable until backend endpoint is connected.',
                          details: previewBundle
                            ? [
                                `Completion: ${dept.completionPct}% (${dept.statusLabel})`,
                                `Tasks: ${dept.openTasks} open · ${dept.overdueTasks} overdue`,
                                'Presentation-only preview — department workflow engine deferred to future sprint.',
                              ]
                            : [
                                'Department summary API (/departments/summary) is not yet available.',
                                'Missing data is not displayed as zero.',
                              ],
                        })
                      }
                    />
                  ))}
                </View>
              </React.Fragment>
            ) : null;

          case 'peopleRail':
            return recentEmployees.length > 0 ? (
              <React.Fragment key="peopleRail">
                <SectionHeader
                  title={i18n.t('home.keyPersonnel')}
                  count={recentEmployees.length}
                />
                <HorizontalCardList
                  data={recentEmployees}
                  keyExtractor={(item) => item.id}
                  renderItem={(item) => (
                    <Pressable
                      style={[
                        styles.personCard,
                        elevation.card,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                          borderRadius: radius.card,
                        },
                      ]}
                      onPress={() => openPreviewOrNavigateEmployee(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.name}, ${item.designation}`}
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

      {/* D5. Projects, Team Highlights & Performance Comparison Preview */}
      <OperationalOverviewSection
        projects={projects}
        teams={teams}
        divisions={visibleDivisions}
        performerCategories={performerCategories}
        overallCompletionPct={kpis.completionPercentage}
        projectsTitle={i18n.t('home.projectsOverview')}
        teamsTitle={i18n.t('home.teamHighlights')}
        trendTitle={i18n.t('home.trendPreview')}
        onSelectDivision={canViewDivisions ? onSelectDivision : undefined}
        onSelectEmployee={(empId) => {
          const found = recentEmployees.find((e) => e.id === empId);
          if (found) {
            openPreviewOrNavigateEmployee(found);
          } else if (!previewActive && !isPreviewEntityId(empId)) {
            onSelectEmployee?.(empId);
          }
        }}
      />

      {/* D6. Simulated AI Insights (Alerts / Development Mock Boundary Only) */}
      {canViewInsights ? (
        <AIInsightsCard
          title={i18n.t('home.aiInsights')}
          insights={insightsData}
        />
      ) : null}

      <View style={styles.floatingBarSpacer} />

      <BottomSheet
        visible={Boolean(previewSheet)}
        onClose={() => setPreviewSheet(null)}
        title={previewSheet?.title || ''}
      >
        {previewSheet ? (
          <View style={styles.previewSheetBody}>
            <AppText variant="captionMedium" tone="muted">
              {previewSheet.subtitle}
            </AppText>
            {previewSheet.details.map((line, idx) => (
              <AppText key={idx} variant="body" style={styles.previewDetailLine}>
                • {line}
              </AppText>
            ))}
          </View>
        ) : null}
      </BottomSheet>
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
  departmentGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  previewSheetBody: {
    gap: 8,
    paddingBottom: 16,
  },
  previewDetailLine: {
    lineHeight: 20,
  },
});
