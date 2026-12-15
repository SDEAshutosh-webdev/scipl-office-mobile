import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TaskKpis, TaskStatus } from '@/contracts/models';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/shared/utilities/formatting';

export interface HomeExecutiveHeroProps {
  kpis?: TaskKpis;
  workforceStats: {
    projects: string;
    staff: string;
    extra: string;
    unutilised: string;
  };
  onNavigateTasks: (statusFilter: TaskStatus | 'open' | 'all') => void;
}

export const HomeExecutiveHero: React.FC<HomeExecutiveHeroProps> = ({
  kpis,
  workforceStats,
  onNavigateTasks,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const rawPct = kpis?.completionPercentage;
  const hasCompletionPct = rawPct !== null && rawPct !== undefined && !Number.isNaN(rawPct);
  const completionPct = hasCompletionPct ? rawPct : 0;

  return (
    <View
      style={[
        styles.heroCard,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.hero,
        },
      ]}
    >
      <View style={styles.topSplit}>
        <View style={styles.mainMetric}>
          <AppText variant="captionMedium" tone="muted">
            {t('home.tasksOverview')}
          </AppText>
          <View style={styles.metricRow}>
            <AppText variant="metric" color={theme.text} style={tabularNums}>
              {hasCompletionPct ? `${formatNumber(completionPct, language)}%` : '—'}
            </AppText>
            <View
              style={[
                styles.statusPill,
                { backgroundColor: theme.expressiveLime, borderRadius: radius.xs },
              ]}
            >
              <AppText variant="captionMedium" color={theme.onExpressiveLime} weight="500">
                {t('kpi.donePct')}
              </AppText>
            </View>
          </View>
          {hasCompletionPct ? (
            <ProgressBar progress={completionPct} height={8} color={theme.primary} />
          ) : null}
        </View>

        <View style={[styles.sideStats, { borderLeftColor: theme.borderSubtle }]}>
          <Pressable
            onPress={() => onNavigateTasks('open')}
            style={styles.statLine}
            accessibilityRole="button"
          >
            <AppText variant="caption" tone="muted">
              {t('kpi.open')}
            </AppText>
            <AppText variant="title" color={theme.primary} weight="600" style={tabularNums}>
              {kpis ? formatNumber(kpis.open, language) : '—'}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => onNavigateTasks('Closed')}
            style={styles.statLine}
            accessibilityRole="button"
          >
            <AppText variant="caption" tone="muted">
              {t('kpi.closed')}
            </AppText>
            <AppText variant="title" color={theme.success} weight="600" style={tabularNums}>
              {kpis ? formatNumber(kpis.closed, language) : '—'}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => onNavigateTasks('Hold')}
            style={styles.statLine}
            accessibilityRole="button"
          >
            <AppText variant="caption" tone="muted">
              {t('kpi.hold')}
            </AppText>
            <AppText variant="title" color={theme.warning} weight="600" style={tabularNums}>
              {kpis && kpis.hold !== null ? formatNumber(kpis.hold, language) : '—'}
            </AppText>
          </Pressable>
        </View>
      </View>

      <View style={[styles.workforceFooter, { borderTopColor: theme.borderSubtle }]}>
        <View style={styles.wfItem}>
          <AppText variant="bodyMedium" weight="600" style={tabularNums}>
            {workforceStats.projects}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('home.totalProjects')}
          </AppText>
        </View>
        <View style={styles.wfItem}>
          <AppText variant="bodyMedium" weight="600" style={tabularNums}>
            {workforceStats.staff}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('home.totalStaff')}
          </AppText>
        </View>
        <View style={styles.wfItem}>
          <AppText variant="bodyMedium" color={theme.warning} weight="600" style={tabularNums}>
            {workforceStats.extra}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('home.extraEmployees')}
          </AppText>
        </View>
        <View style={styles.wfItem}>
          <AppText variant="bodyMedium" color={theme.danger} weight="600" style={tabularNums}>
            {workforceStats.unutilised}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('home.unutilisedStaff')}
          </AppText>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  heroCard: {
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  topSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  mainMetric: {
    flex: 1.3,
    gap: 8,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sideStats: {
    flex: 1,
    borderLeftWidth: 1,
    paddingLeft: 16,
    gap: 8,
  },
  statLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  workforceFooter: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  wfItem: {
    flex: 1,
    gap: 2,
  },
});
