import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DashboardResponse, TaskItem } from '@/contracts/models';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { EmptyState } from '@/design-system/components/EmptyState';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/shared/utilities/formatting';
import { TaskCard } from '@/features/tasks/components/TaskCard';

export interface HomeEmployeeExperienceProps {
  homeData?: DashboardResponse;
  canAssign: boolean;
  canViewAttendance: boolean;
  onNavigateTasks: (params?: {
    tab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
    statusFilter?: 'all' | 'open' | 'Closed' | 'Hold' | 'Reopened';
  }) => void;
  onNavigateAssign: () => void;
  onNavigateAttendance: () => void;
  onSelectTask: (taskId: string) => void;
  children?: React.ReactNode;
}

export const HomeEmployeeExperience: React.FC<HomeEmployeeExperienceProps> = ({
  homeData,
  canAssign,
  canViewAttendance,
  onNavigateTasks,
  onNavigateAssign,
  onNavigateAttendance,
  onSelectTask,
  children,
}) => {
  const { theme, radius, motion } = useAppTheme();
  const { t, language } = useTranslation();

  const kpis = homeData?.taskSummary;
  const daily = homeData?.dailySummary;
  const att = homeData?.attendanceSummary;
  const todayTasks: TaskItem[] = homeData?.needsAttention || [];

  // Never substitute unrelated measures (like myActions or todayTasks.length) for taskSummary.open
  const openCount = kpis?.open;
  const dueTodayCount = daily?.dueToday;
  const completionPct = kpis?.completionPercentage;
  const hasOpenCount = openCount !== null && openCount !== undefined && !Number.isNaN(openCount);
  const hasCompletionPct =
    completionPct !== null && completionPct !== undefined && !Number.isNaN(completionPct);

  return (
    <View style={styles.container}>
      {/* Meaningful Blue Focal Section */}
      <View
        style={[
          styles.focusCard,
          {
            backgroundColor: theme.expressiveBlue,
            borderRadius: radius.xl,
          },
        ]}
      >
        <View style={styles.focusTop}>
          <AppText variant="captionMedium" color="rgba(255,255,255,0.85)" weight="500">
            {t('home.tasksOverview')}
          </AppText>
          {dueTodayCount !== null && dueTodayCount !== undefined && dueTodayCount > 0 ? (
            <View
              style={[
                styles.focusPill,
                { backgroundColor: theme.expressiveYellow, borderRadius: radius.xs },
              ]}
            >
              <AppText variant="captionMedium" color={theme.onExpressiveYellow} weight="500">
                {formatNumber(dueTodayCount, language)} {t('home.dueToday')}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.focusMetricRow}>
          <AppText variant="metric" color={theme.onExpressiveBlue} style={tabularNums}>
            {hasOpenCount ? formatNumber(openCount, language) : '—'}
          </AppText>
          <AppText variant="body" color="rgba(255,255,255,0.85)" style={styles.focusSubtitle}>
            {t('kpi.open')}
          </AppText>
        </View>
        <View style={styles.progressBlock}>
          <View style={styles.progressHeader}>
            <AppText variant="caption" color="rgba(255,255,255,0.8)">{t('kpi.donePct')}</AppText>
            <AppText variant="captionMedium" color="#D6EF9D" weight="500" style={tabularNums}>
              {hasCompletionPct ? `${formatNumber(completionPct, language)}%` : '—'}
            </AppText>
          </View>
          {hasCompletionPct ? (
            <ProgressBar
              progress={completionPct}
              height={6}
              color="#D6EF9D"
              trackColor="rgba(255,255,255,0.22)"
            />
          ) : null}
        </View>

        <View style={styles.focusActions}>
          <Pressable
            onPress={() => onNavigateTasks({ tab: 'assignedToMe', statusFilter: 'open' })}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.focalPrimaryBtn,
              {
                backgroundColor: '#FFFFFF',
                borderRadius: radius.md,
                opacity: pressed ? 0.9 : 1,
                transform: [{ scale: pressed ? motion.pressScale : 1 }],
              },
            ]}
          >
            <AppText variant="bodyMedium" color={theme.expressiveBlue} weight="600">
              {t('home.myTasks')}
            </AppText>
            <AppIcon name="ChevronRight" size={16} color={theme.expressiveBlue} />
          </Pressable>
          {canAssign ? (
            <Pressable
              onPress={onNavigateAssign}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.focalSecondaryBtn,
                {
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  borderRadius: radius.md,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <AppText variant="bodyMedium" color="#FFFFFF" weight="500">
                {t('home.assignTask')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Today's Work List */}
      <SectionHeader
        title={t('home.needsAttention')}
        count={todayTasks.length > 0 ? todayTasks.length : undefined}
        actionLabel={t('common.viewAll')}
        onAction={() => onNavigateTasks({ tab: 'assignedToMe', statusFilter: 'all' })}
      />

      {todayTasks.length > 0 ? (
        <View style={styles.taskList}>
          {todayTasks.slice(0, 5).map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              showAssignee={false}
              onPress={() => onSelectTask(task.id)}
            />
          ))}
        </View>
      ) : (
        children ?? (
          <EmptyState
            title={t('home.allCaughtUpTitle')}
            description={t('home.allCaughtUpDesc')}
          />
        )
      )}

      {/* Compact Attendance Strip */}
      {canViewAttendance && att ? (
        <Pressable
          onPress={onNavigateAttendance}
          style={({ pressed }) => [
            styles.attendanceStrip,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.card,
              opacity: pressed ? 0.88 : 1,
            },
          ]}
          accessibilityRole="button"
        >
          <View style={styles.attLeft}>
            <View
              style={[
                styles.attIconBox,
                { backgroundColor: theme.expressiveLime, borderRadius: radius.sm },
              ]}
            >
              <AppIcon name="Calendar" size={16} color={theme.onExpressiveLime} />
            </View>
            <View>
              <AppText variant="title" weight="500">
                {t('home.todayAttendance')}
              </AppText>
              <AppText variant="caption" tone="muted" style={tabularNums}>
                {formatNumber(att.present, language)} {t('attendance.present')} ·{' '}
                {formatNumber(att.late, language)} {t('attendance.late')}
              </AppText>
            </View>
          </View>
          <AppIcon name="ChevronRight" size={18} color={theme.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  focusCard: {
    padding: 20,
    gap: 16,
  },
  focusTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  focusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  focusMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  focusSubtitle: {
    flex: 1,
  },
  progressBlock: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  focusActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  focalPrimaryBtn: {
    flex: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  focalSecondaryBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  taskList: {
    gap: 4,
  },
  attendanceStrip: {
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  attIconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
