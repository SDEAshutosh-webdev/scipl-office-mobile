import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { HorizontalCardList } from '@/design-system/components/HorizontalCardList';
import { Avatar } from '@/design-system/components/Avatar';
import { ErrorState } from '@/design-system/components/ErrorState';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { useReviewQueueSummaryQuery } from '@/features/tasks/hooks/useTasks';
import { useSessionStore } from '@/engines/session/session.service';
import { useDivisionOverviewQuery } from '../hooks/useDivisions';
import { useTranslation } from '@/i18n';

export interface DivisionDetailScreenProps {
  divisionId: string;
  onBack: () => void;
  onAssignToDivision?: (divisionId: string) => void;
  onSelectTask: (taskId: string) => void;
}

export const DivisionDetailScreen: React.FC<DivisionDetailScreenProps> = ({
  divisionId,
  onBack,
  onAssignToDivision,
  onSelectTask,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const canSee = useSessionStore((s) => s.canSee);
  const canAssign = canSee('tasks.assign');
  const canViewAttendance = canSee('attendance.view') || canSee('attendance.read_scope');
  const canViewPeople = canSee('employees.read') || canSee('employees.view');
  const canReviewWorkload =
    canSee('tasks.review') || canSee('tasks.qa') || canSee('tasks.approve');
  const [period, setPeriod] = useState<PeriodPreset>('today');
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(null);
  const [managerTab, setManagerTab] = useState<'tasks' | 'teams' | 'people'>('tasks');

  const { data: overview, isLoading, isError, error, refetch } = useDivisionOverviewQuery(
    divisionId,
    period
  );
  const { data: reviewSummary } = useReviewQueueSummaryQuery(
    { divisionId },
    canReviewWorkload
  );

  if (isLoading && !overview) {
    return (
      <DetailLayout
        header={
          <View style={styles.header}>
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <AppText variant="label" color={theme.primary} weight="600">
                ← Back
              </AppText>
            </Pressable>
          </View>
        }
      >
        <AppText variant="body" tone="muted">
          Loading division...
        </AppText>
      </DetailLayout>
    );
  }

  if (isError || !overview) {
    return (
      <DetailLayout
        header={
          <View style={styles.header}>
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <AppText variant="label" color={theme.primary} weight="600">
                ← Back
              </AppText>
            </Pressable>
          </View>
        }
      >
        <ErrorState
          title={t('org.unableToLoadDivision')}
          error={error}
          onRetry={refetch}
        />
      </DetailLayout>
    );
  }

  const division = overview.resource;
  const kpis = overview.taskSummary;
  const taskKpiItems: KpiItem[] = [
    { key: 'total', label: 'Total', value: kpis?.total ?? '--' },
    { key: 'open', label: 'Open', value: kpis ? kpis.open : '--', tone: 'info' },
    { key: 'closed', label: 'Closed', value: kpis ? kpis.closed : '--', tone: 'success' },
    { key: 'hold', label: 'Hold', value: kpis?.hold ?? '--', tone: 'danger' },
    { key: 'reopen', label: 'Reopen', value: kpis?.reopened ?? '--', tone: 'warning' },
    { key: 'done', label: 'Done %', value: kpis ? `${kpis.completionPercentage}%` : '--', tone: 'success' },
  ];

  const divisionTasks = overview.tasks;
  const divisionTeams = overview.teams;
  const divisionProjects = overview.projects;
  const divisionEmployees = overview.people;

  return (
    <DetailLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
            <AppText variant="label" color={theme.primary} weight="600">
              ← Back
            </AppText>
          </Pressable>
          {/* 1. Division identification and quick assignment */}
          <View style={styles.idRow}>
            <View style={styles.idInfo}>
              <View style={[styles.codeBadge, { backgroundColor: theme.primaryLight }]}>
                <AppText variant="captionMedium" color={theme.primary}>
                  {division.code}
                </AppText>
              </View>
              <AppText variant="h2" weight="700">
                {division.name}
              </AppText>
              <AppText variant="caption" tone="muted">
                {division.peopleCount} Staff · {division.teamsCount ?? '—'} Teams · {division.projectsCount ?? '—'} Projects
              </AppText>
            </View>
            {onAssignToDivision && canAssign && (
              <AppButton
                label="+ Assign"
                size="sm"
                onPress={() => onAssignToDivision(division.id)}
              />
            )}
          </View>
        </View>
      }
    >
      {/* 2. Reporting period */}
      <View style={styles.periodRow}>
        <PeriodSelector selected={period} onSelect={setPeriod} />
      </View>

      {/* 3. Compact task KPI strip */}
      <KpiStrip items={taskKpiItems} />
      {canReviewWorkload && (reviewSummary?.totalPending ?? 0) > 0 ? (
        <View
          style={[
            styles.attBox,
            {
              backgroundColor: theme.accentLight,
              borderColor: theme.accentBorder,
              borderRadius: radius.md,
              marginBottom: 10,
            },
          ]}
        >
          <AppText variant="captionMedium" weight="700" color={theme.accent}>
            Review Queue: {reviewSummary?.totalPending ?? 0} awaiting action
          </AppText>
        </View>
      ) : null}

      {/* 4. Tasks (compact preview 1-2 items) */}
      <SectionHeader title="Division Tasks" count={divisionTasks.length} />
      {divisionTasks.slice(0, 2).map((t) => (
        <TaskCard key={t.id} task={t} onPress={() => onSelectTask(t.id)} />
      ))}

      {/* 5. Division leadership with inline manager expansion */}
      <SectionHeader title="Division Leadership" count={1} />
      <Pressable
        style={[
          styles.leaderCard,
          {
            backgroundColor: theme.surface,
            borderColor: selectedManagerId === division.leader.id ? theme.primary : theme.border,
            borderRadius: radius.md,
          },
        ]}
        onPress={() =>
          setSelectedManagerId(
            selectedManagerId === division.leader.id ? null : division.leader.id
          )
        }
      >
        <Avatar name={division.leader.name} size={44} />
        <View style={styles.leaderInfo}>
          <AppText variant="title" weight="700">
            {division.leader.name}
          </AppText>
          <AppText variant="caption" tone="muted">
            {division.leader.designation} · Today: Present
          </AppText>
        </View>
        <AppText variant="captionMedium" color={theme.primary}>
          {selectedManagerId === division.leader.id ? 'Collapse ▲' : 'View Team ▼'}
        </AppText>
      </Pressable>

      {/* Expandable Manager Inline Panel */}
      {selectedManagerId === division.leader.id && (
        <View
          style={[
            styles.managerPanel,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.managerTabRow}>
            {(['tasks', 'teams', 'people'] as const).map((tab) => (
              <Pressable
                key={tab}
                style={[
                  styles.tabBtn,
                  managerTab === tab && { borderBottomColor: theme.primary, borderBottomWidth: 2 },
                ]}
                onPress={() => setManagerTab(tab)}
              >
                <AppText
                  variant="label"
                  color={managerTab === tab ? theme.primary : theme.textSecondary}
                  weight={managerTab === tab ? '700' : '500'}
                >
                  {tab.toUpperCase()}
                </AppText>
              </Pressable>
            ))}
          </View>
          <View style={styles.panelContent}>
            {managerTab === 'tasks' && (
              <AppText variant="caption" tone="secondary">
                Managing {divisionTasks.length} active tasks across {divisionTeams.length} teams.
              </AppText>
            )}
            {managerTab === 'teams' && (
              <AppText variant="caption" tone="secondary">
                Leading teams: {divisionTeams.map((t) => t.name).join(', ')}.
              </AppText>
            )}
            {managerTab === 'people' && (
              <AppText variant="caption" tone="secondary">
                Total supervised personnel: {division.peopleCount} members.
              </AppText>
            )}
          </View>
        </View>
      )}

      {/* 6. Compact attendance statistics (independent attendance permission) */}
      {canViewAttendance && overview.attendanceSummary ? (
        <>
          <SectionHeader title="Division Attendance" />
          <View
            style={[
              styles.attBox,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.attCol}>
              <AppText variant="metricSmall" color={theme.success} weight="700">
                {overview.attendanceSummary.present}
              </AppText>
              <AppText variant="caption" tone="muted">Present</AppText>
            </View>
            <View style={styles.attCol}>
              <AppText variant="metricSmall" color={theme.warning} weight="700">
                {overview.attendanceSummary.late}
              </AppText>
              <AppText variant="caption" tone="muted">Late</AppText>
            </View>
            <View style={styles.attCol}>
              <AppText variant="metricSmall" color={theme.danger} weight="700">
                {overview.attendanceSummary.absent}
              </AppText>
              <AppText variant="caption" tone="muted">Absent</AppText>
            </View>
          </View>
        </>
      ) : null}

      {/* 7. Employees Rail (independent people permission) */}
      {canViewPeople ? (
        <>
          <SectionHeader title="Division Employees" count={divisionEmployees.length} />
          <HorizontalCardList
            data={divisionEmployees}
            keyExtractor={(item) => item.id}
            renderItem={(item) => (
              <View
                style={[
                  styles.empCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Avatar name={item.name} size={36} />
                <AppText variant="captionMedium" weight="700" numberOfLines={1}>
                  {item.name}
                </AppText>
                <AppText variant="caption" tone="muted" numberOfLines={1}>
                  {item.designation}
                </AppText>
              </View>
            )}
          />
        </>
      ) : null}

      {/* 8. Teams list */}
      <SectionHeader title="Operational Teams" count={divisionTeams.length} />
      {divisionTeams.map((team) => (
        <View
          key={team.id}
          style={[
            styles.teamRow,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View>
            <AppText variant="bodyMedium" weight="700">
              {team.name}
            </AppText>
            <AppText variant="caption" tone="muted">
              Lead: {team.lead.name} · {team.memberCount} members
            </AppText>
          </View>
          <AppText variant="captionMedium" color={theme.primary}>
            {team.openTasksCount} Open Tasks
          </AppText>
        </View>
      ))}

      {/* 9. Projects list */}
      <SectionHeader title="Division Projects" count={divisionProjects.length} />
      {divisionProjects.map((proj) => (
        <View
          key={proj.id}
          style={[
            styles.teamRow,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View>
            <AppText variant="bodyMedium" weight="700">
              {proj.name}
            </AppText>
            <AppText variant="caption" tone="muted">
              Manager: {proj.manager.name}{proj.memberCount != null ? ` · ${proj.memberCount} personnel` : ''}
            </AppText>
          </View>
          <AppText variant="captionMedium" color={theme.primary} weight="700">
            {proj.completionPercentage}% Done
          </AppText>
        </View>
      ))}
    </DetailLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  backBtn: {
    paddingVertical: 4,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  idInfo: {
    flex: 1,
    gap: 4,
  },
  codeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  periodRow: {
    marginBottom: 8,
  },
  leaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  leaderInfo: {
    flex: 1,
  },
  managerPanel: {
    borderWidth: 1,
    marginTop: 6,
    overflow: 'hidden',
  },
  managerTabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E8E6DF',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  panelContent: {
    padding: 14,
  },
  attBox: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 12,
    borderWidth: 1,
  },
  attCol: {
    alignItems: 'center',
  },
  empCard: {
    width: 120,
    padding: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
});
