import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChoiceChips } from '@/design-system/components/ChoiceChips';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { PeriodPreset, PeriodSelector } from '@/design-system/components/PeriodSelector';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useFinancialTrendsQuery } from '@/features/finance/hooks/useFinance';
import type { TrendPoint } from '@/contracts/models';
import { useTranslation } from '@/i18n';
import { formatPercent } from '@/shared/utilities/formatting';
import { useTrendAnalyticsQuery } from '../hooks/useAnalytics';

function averageOf(points: readonly TrendPoint[]): number | null {
  const values = points.map((p) => p.value).filter((v): v is number => v !== null);
  return values.length > 0 ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

const SeriesCard: React.FC<{ title: string; points: readonly TrendPoint[] }> = ({ title, points }) => {
  const { theme, radius } = useAppTheme();
  const { t, language, locale } = useTranslation();

  const formatDate = (iso: string) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? iso
      : date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.row}>
        <AppText variant="bodyMedium" weight="600">{title}</AppText>
        <AppText variant="captionMedium" tone="secondary">
          {t('analytics.avg')}: {formatPercent(averageOf(points), language)}
        </AppText>
      </View>
      {points.map((point) => (
        <View key={point.date} accessible style={styles.point}>
          <View style={styles.row}>
            <AppText variant="captionMedium" weight="500">{formatDate(point.date)}</AppText>
            <AppText variant="captionMedium" weight="600">{formatPercent(point.value, language)}</AppText>
          </View>
          {point.value !== null ? (
            <ProgressBar progress={Math.max(0, Math.min(100, point.value))} color={theme.primary} />
          ) : null}
        </View>
      ))}
    </View>
  );
};

export const TrendsScreen: React.FC = () => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<PeriodPreset>('week');
  const [divisionId, setDivisionId] = useState<string | undefined>(undefined);

  const { data: homeData } = useDashboardHomeQuery('today', null);
  const divisions = homeData?.divisions ?? [];
  const { data, isLoading, isError, error, refetch } = useTrendAnalyticsQuery(period, divisionId);
  const { data: financePoints = [] } = useFinancialTrendsQuery(divisionId);

  return (
    <ScreenLayout>
      <View style={styles.container}>
        <AppText variant="h1" weight="500">{t('analytics.trendsTitle')}</AppText>
        <PeriodSelector selected={period} onSelect={setPeriod} />
        {divisions.length > 1 ? (
          <ChoiceChips
            options={divisions}
            selectedId={divisionId}
            allLabel={t('home.allDivisions')}
            onSelect={setDivisionId}
          />
        ) : null}

        {isLoading ? (
          <Skeleton height={140} />
        ) : isError ? (
          <ErrorState title={t('analytics.trendsUnavailable')} error={error} onRetry={refetch} />
        ) : !data || data.points.length === 0 ? (
          <EmptyState title={t('analytics.noTrendsTitle')} description={t('analytics.noTrendsDesc')} />
        ) : (
          <SeriesCard title={t('analytics.completion')} points={data.points} />
        )}

        {financePoints.length > 0 ? (
          <SeriesCard
            title={t('analytics.budgetUsed')}
            points={financePoints.map((p) => ({ date: p.date, value: p.budgetUtilisationPct }))}
          />
        ) : null}
      </View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  container: { paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  card: { borderWidth: 1, padding: 14, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  point: { gap: 4 },
});
