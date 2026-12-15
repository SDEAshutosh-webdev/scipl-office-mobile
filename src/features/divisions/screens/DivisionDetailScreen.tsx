import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ErrorState } from '@/design-system/components/ErrorState';
import { KpiItem, KpiStrip } from '@/design-system/components/KpiStrip';
import { PeriodPreset, PeriodSelector } from '@/design-system/components/PeriodSelector';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { Skeleton } from '@/design-system/components/Skeleton';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useProjectsListQuery } from '@/features/projects/hooks/useProjects';
import { useCanCreateTask } from '@/features/tasks/hooks/useTaskRbacGuard';
import { useAssignableUsersQuery } from '@/features/teams/hooks/useTeamMembers';
import { useTeamsListQuery } from '@/features/teams/hooks/useTeams';
import { useTranslation } from '@/i18n';
import { formatNumber, formatPercent } from '@/shared/utilities/formatting';
import { useDivisionOverviewQuery } from '../hooks/useDivisions';

export interface DivisionDetailScreenProps {
  divisionId: string;
  onBack: () => void;
  onAssignToDivision?: (divisionId: string) => void;
}

const PREVIEW_SIZE = 10;

interface PreviewSectionProps {
  title: string;
  emptyTitle: string;
  query: {
    data?: { totalCount: number };
    isLoading: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
  };
  rows: Array<{ id: number; title: string; subtitle: string; value?: string }>;
}

const PreviewSection: React.FC<PreviewSectionProps> = ({ title, emptyTitle, query, rows }) => {
  const { theme, radius } = useAppTheme();
  return (
    <View style={styles.section}>
      <SectionHeader title={title} count={query.data?.totalCount} />
      {query.isLoading ? (
        <Skeleton height={60} />
      ) : query.isError ? (
        <ErrorState title={title} error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <AppText variant="caption" tone="muted">{emptyTitle}</AppText>
      ) : (
        rows.map((row) => (
          <View
            key={row.id}
            style={[
              styles.row,
              { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
            ]}
          >
            <View style={styles.rowInfo}>
              <AppText variant="bodyMedium" weight="700" numberOfLines={1}>{row.title}</AppText>
              <AppText variant="caption" tone="muted" numberOfLines={1}>{row.subtitle}</AppText>
            </View>
            {row.value ? (
              <AppText variant="captionMedium" color={theme.primary} weight="700">{row.value}</AppText>
            ) : null}
          </View>
        ))
      )}
    </View>
  );
};

export const DivisionDetailScreen: React.FC<DivisionDetailScreenProps> = ({
  divisionId,
  onBack,
  onAssignToDivision,
}) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();
  const canSee = useSessionStore((s) => s.canSee);
  const canAssign = useCanCreateTask();
  const canViewTeams = canSee('teams.view');
  const canViewProjects = canSee('projects.view');
  const canViewPeople = canSee('employees.read');
  const [period, setPeriod] = useState<PeriodPreset>('today');

  const scope = { divisionId: Number(divisionId), pageSize: PREVIEW_SIZE };
  const overviewQuery = useDivisionOverviewQuery(divisionId, period);
  const teamsQuery = useTeamsListQuery(scope, canViewTeams);
  const projectsQuery = useProjectsListQuery(scope, canViewProjects);
  const peopleQuery = useAssignableUsersQuery(scope, canViewPeople);

  const overview = overviewQuery.data;
  const kpis = overview?.taskSummary;
  const kpiItems: KpiItem[] = [
    { key: 'total', label: t('kpi.total'), value: formatNumber(kpis?.total, language) },
    { key: 'open', label: t('kpi.open'), value: formatNumber(kpis?.open, language), tone: 'info' },
    { key: 'closed', label: t('kpi.closed'), value: formatNumber(kpis?.closed, language), tone: 'success' },
    { key: 'hold', label: t('kpi.hold'), value: formatNumber(kpis?.hold, language), tone: 'danger' },
    { key: 'reopen', label: t('kpi.reopen'), value: formatNumber(kpis?.reopened, language), tone: 'warning' },
    { key: 'done', label: t('kpi.donePct'), value: formatPercent(kpis?.completionPercentage, language), tone: 'success' },
  ];

  return (
    <DetailLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn} accessibilityRole="button">
            <AppText variant="label" color={theme.primary} weight="600">← {t('common.back')}</AppText>
          </Pressable>
          <View style={styles.titleRow}>
            <View style={styles.rowInfo}>
              <AppText variant="h2" weight="700">{overview?.name ?? t('org.divisionTitle')}</AppText>
              {overview ? (
                <AppText variant="caption" tone="muted">
                  {formatNumber(overview.peopleCount, language)} {t('org.staffLabel')}
                </AppText>
              ) : null}
            </View>
            {onAssignToDivision && canAssign ? (
              <AppButton label={t('tasks.assignTask')} size="sm" onPress={() => onAssignToDivision(divisionId)} />
            ) : null}
          </View>
        </View>
      }
    >
      <PeriodSelector selected={period} onSelect={setPeriod} />

      {overviewQuery.isLoading ? (
        <Skeleton height={90} />
      ) : overviewQuery.isError ? (
        <ErrorState
          title={t('org.unableToLoadDivision')}
          error={overviewQuery.error}
          onRetry={overviewQuery.refetch}
        />
      ) : (
        <KpiStrip items={kpiItems} />
      )}

      {canViewTeams ? (
        <PreviewSection
          title={t('nav.teams')}
          emptyTitle={t('workspace.teams.emptyTitle')}
          query={teamsQuery}
          rows={(teamsQuery.data?.items ?? []).map((team) => ({
            id: team.id,
            title: team.teamName,
            subtitle: `${t('org.leadLabel')}: ${team.leadName} · ${t('workspace.teams.membersCount', { count: team.memberCount })}`,
            value: t('org.openCount', { count: team.activeWorkItemsCount }),
          }))}
        />
      ) : null}

      {canViewProjects ? (
        <PreviewSection
          title={t('nav.projects')}
          emptyTitle={t('workspace.projects.emptyTitle')}
          query={projectsQuery}
          rows={(projectsQuery.data?.items ?? []).map((project) => ({
            id: project.id,
            title: project.projectName,
            subtitle: `${t('org.managerLabel')}: ${project.projectManagerName || '—'}`,
            value: formatPercent(project.progressPercentage, language),
          }))}
        />
      ) : null}

      {canViewPeople ? (
        <PreviewSection
          title={t('nav.people')}
          emptyTitle={t('org.noEmployeesTitle')}
          query={peopleQuery}
          rows={(peopleQuery.data?.items ?? []).map((person) => ({
            id: person.userId,
            title: person.fullName,
            subtitle: `${person.employeeCode} · ${person.primaryRole}`,
          }))}
        />
      ) : null}
    </DetailLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  backBtn: { paddingVertical: 4, alignSelf: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  section: { gap: 8, marginTop: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  rowInfo: { flex: 1, gap: 2 },
});
