import React from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type {
  AttendanceKpis,
  DashboardResponse,
  DivisionItem,
  EmployeeItem,
  TaskItem,
  TaskStatus,
} from '@/contracts/models';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { PeriodPreset } from '@/design-system/components/PeriodSelector';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import { AIInsightsCard } from './AIInsightsCard';
import { DailySummaryRow } from './DailySummaryRow';
import { HomeExecutiveHero } from './HomeExecutiveHero';
import {
  ExecutiveAttendanceSection,
  ExecutiveDivisionsSection,
  ExecutivePeopleSection,
  ExecutiveTasksSection,
} from './HomeExecutiveSections';
import { HomePeriodFilterBar } from './HomePeriodFilterBar';
import { QuickActionCard } from './QuickActionCard';

export interface HomeExecutiveWorkspaceProps {
  homeData?: DashboardResponse;
  insightsData?: any;
  period: PeriodPreset;
  onSelectPeriod: (p: PeriodPreset) => void;
  scopedDivisions: DivisionItem[];
  visibleDivisions: DivisionItem[];
  activeDivisionId: string | null;
  onSelectDivision: (id: string | null) => void;
  onOpenDivision: (id: string) => void;
  priorityTasks: TaskItem[];
  needsAttentionList: TaskItem[] | null;
  recentEmployees: EmployeeItem[];
  workforceStats: { projects: string; staff: string; extra: string; unutilised: string };
  attKpis?: AttendanceKpis;
  reviewPendingCount: number;
  canAssign: boolean;
  canViewDivisions: boolean;
  canViewAttendance: boolean;
  canReviewWorkload: boolean;
  canViewInsights: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onMicPress: () => void;
  isRecording: boolean;
  voiceFeedback: string | null;
  onNavigateAssign: (recipientId?: string) => void;
  onNavigateTasks: (params?: {
    tab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
    statusFilter?: TaskStatus | 'open' | 'all';
    divisionId?: string | null;
    period?: string;
  }) => void;
  onSelectTask: (taskId: string) => void;
  onSelectEmployee?: (id: string) => void;
  onNavigateDirectory?: () => void;
  onNavigateAttendance: (params?: {
    period?: string;
    divisionId?: string | null;
    statusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
  }) => void;
}

export const HomeExecutiveWorkspace: React.FC<HomeExecutiveWorkspaceProps> = ({
  homeData,
  insightsData,
  period,
  onSelectPeriod,
  scopedDivisions,
  visibleDivisions,
  activeDivisionId,
  onSelectDivision,
  onOpenDivision,
  priorityTasks,
  needsAttentionList,
  recentEmployees,
  workforceStats,
  attKpis,
  reviewPendingCount,
  canAssign,
  canViewDivisions,
  canViewAttendance,
  canReviewWorkload,
  canViewInsights,
  searchQuery,
  onSearchChange,
  onMicPress,
  isRecording,
  voiceFeedback,
  onNavigateAssign,
  onNavigateTasks,
  onSelectTask,
  onSelectEmployee,
  onNavigateDirectory,
  onNavigateAttendance,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 900;

  const kpis = homeData?.taskSummary;

  const toolbar = (
    <View style={[styles.toolbar, isDesktop && styles.desktopToolbar]}>
      <View style={styles.filterWrap}>
        <HomePeriodFilterBar
          period={period}
          onSelectPeriod={onSelectPeriod}
          canViewDivisions={canViewDivisions}
          divisions={scopedDivisions}
          activeDivisionId={activeDivisionId}
          onSelectDivision={onSelectDivision}
        />
      </View>
      {isDesktop && canAssign ? (
        <View style={styles.desktopActions}>
          <AppButton
            label={t('home.assignedByMe')}
            variant="secondary"
            size="sm"
            onPress={() => onNavigateTasks({ tab: 'assignedByMe', divisionId: activeDivisionId, period })}
          />
          <AppButton label={t('home.assignTask')} variant="primary" size="sm" onPress={() => onNavigateAssign()} />
        </View>
      ) : null}
    </View>
  );

  const reviewBanner =
    canReviewWorkload && reviewPendingCount > 0 ? (
      <Pressable
        testID="home-review-workload-banner"
        accessibilityRole="button"
        onPress={() => onNavigateTasks({ tab: 'reviewQueue', divisionId: activeDivisionId, period })}
        style={[
          styles.reviewBanner,
          { backgroundColor: theme.expressiveBlueSoft, borderColor: theme.accentBorder, borderRadius: radius.md },
        ]}
      >
        <AppText variant="captionMedium" weight="500" color={theme.primary}>
          {t('home.reviewWorkloadTitle')}
        </AppText>
        <AppText variant="captionMedium" weight="500" color={theme.primary} style={tabularNums}>
          {t('home.reviewWorkloadPending', { count: reviewPendingCount })} →
        </AppText>
      </Pressable>
    ) : null;

  const divisionsBlock = canViewDivisions ? (
    <ExecutiveDivisionsSection divisions={visibleDivisions} isDesktop={isDesktop} onOpenDivision={onOpenDivision} />
  ) : null;

  const tasksBlock = (
    <ExecutiveTasksSection
      priorityTasks={priorityTasks}
      needsAttentionList={needsAttentionList}
      activeDivisionId={activeDivisionId}
      period={period}
      onSelectTask={onSelectTask}
      onNavigateTasks={onNavigateTasks}
    />
  );

  const attendanceBlock = canViewAttendance ? (
    <ExecutiveAttendanceSection
      attKpis={attKpis}
      period={period}
      activeDivisionId={activeDivisionId}
      onNavigateAttendance={onNavigateAttendance}
    />
  ) : null;

  const peopleBlock = (
    <ExecutivePeopleSection
      employees={recentEmployees}
      onSelectEmployee={onSelectEmployee}
      onNavigateDirectory={onNavigateDirectory}
    />
  );

  const dailySummaryBlock = homeData?.dailySummary ? (
    <DailySummaryRow
      summary={homeData.dailySummary}
      onActionPress={() => onNavigateTasks({ tab: 'all', divisionId: activeDivisionId, period })}
    />
  ) : null;

  return (
    <View style={styles.container}>
      {toolbar}

      {!isDesktop ? (
        <QuickActionCard
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onMicPress={onMicPress}
          isRecording={isRecording}
          voiceFeedback={voiceFeedback}
          onAssignPress={(recipientId) => onNavigateAssign(recipientId)}
          onMyTasksPress={() => onNavigateTasks({ tab: 'assignedByMe', divisionId: activeDivisionId, period })}
          onSelectEmployee={onSelectEmployee}
          onOpenDirectory={onNavigateDirectory}
          employees={recentEmployees}
          canAssign={canAssign}
          assignLabel={t('home.assignTask')}
          myTasksLabel={t('home.assignedByMe')}
          myTasksCount={homeData?.dailySummary?.myActions ?? 0}
          searchPlaceholder={t('home.searchEmployeePlaceholder')}
        />
      ) : null}

      <HomeExecutiveHero
        kpis={kpis}
        workforceStats={workforceStats}
        onNavigateTasks={(statusFilter) =>
          onNavigateTasks({ tab: 'all', statusFilter, divisionId: activeDivisionId, period })
        }
      />

      {reviewBanner}

      {isDesktop ? (
        <View style={styles.desktopColumns}>
          <View style={styles.desktopMainCol}>
            {divisionsBlock}
            {tasksBlock}
          </View>
          <View style={styles.desktopSideCol}>
            {attendanceBlock}
            {dailySummaryBlock}
            {peopleBlock}
            {canViewInsights && insightsData ? (
              <AIInsightsCard title={t('home.aiInsights')} insights={insightsData} />
            ) : null}
          </View>
        </View>
      ) : (
        <>
          {dailySummaryBlock}
          {attendanceBlock}
          {tasksBlock}
          {divisionsBlock}
          {peopleBlock}
          {canViewInsights && insightsData ? (
            <AIInsightsCard title={t('home.aiInsights')} insights={insightsData} />
          ) : null}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 16 },
  toolbar: { gap: 12 },
  desktopToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  filterWrap: { flex: 1 },
  desktopActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reviewBanner: {
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  desktopColumns: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  desktopMainCol: { flex: 1.55, gap: 20 },
  desktopSideCol: { flex: 1, gap: 16 },
});
