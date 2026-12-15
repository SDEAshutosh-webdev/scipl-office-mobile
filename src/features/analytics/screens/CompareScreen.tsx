import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import type { CompareEntityRow } from '@/contracts/models';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { PeriodPreset, PeriodSelector } from '@/design-system/components/PeriodSelector';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useFinancialCompareQuery } from '@/features/finance/hooks/useFinance';
import { useTranslation } from '@/i18n';
import { formatNumber, formatPercent } from '@/shared/utilities/formatting';
import { useCompareAnalyticsQuery } from '../hooks/useAnalytics';

export const CompareScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const [period, setPeriod] = useState<PeriodPreset>('month');

  const { data, isLoading, isError, error, isRefetching, refetch } = useCompareAnalyticsQuery(period);
  const { data: financeRows = [] } = useFinancialCompareQuery(period);

  const cardStyle = [
    styles.card,
    { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
  ];
  const metric = (label: string, value: string) => (
    <View style={styles.metricCell}>
      <AppText variant="caption" tone="muted">{label}</AppText>
      <AppText variant="title" weight="700">{value}</AppText>
    </View>
  );

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <AppText variant="h1" weight="700">{t('analytics.compareTitle')}</AppText>
          <AppText variant="caption" tone="muted">{t('home.divisions')}</AppText>
          <PeriodSelector selected={period} onSelect={setPeriod} />
        </View>
      }
    >
      <FlatList<CompareEntityRow>
        data={data?.rows ?? []}
        keyExtractor={(item) => item.entityId}
        contentContainerStyle={styles.listContent}
        refreshing={isRefetching}
        onRefresh={refetch}
        renderItem={({ item }) => (
          <View accessible style={cardStyle}>
            <AppText variant="bodyMedium" weight="700">{item.entityName}</AppText>
            <View style={styles.metricsRow}>
              {metric(t('analytics.totalTasks'), formatNumber(item.totalTasks, language))}
              {metric(t('analytics.completion'), formatPercent(item.completionPercentage, language))}
            </View>
          </View>
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.skeletons}>
              <Skeleton height={88} />
              <Skeleton height={88} />
            </View>
          ) : isError ? (
            <ErrorState title={t('analytics.compareUnavailable')} error={error} onRetry={refetch} />
          ) : (
            <EmptyState title={t('analytics.noComparisonData')} description={t('analytics.noComparisonDesc')} />
          )
        }
        ListFooterComponent={
          financeRows.length > 0 ? (
            <View style={cardStyle}>
              <AppText variant="bodyMedium" weight="700">{t('analytics.financeTitle')}</AppText>
              {financeRows.map((row) => (
                <View key={row.entityId} style={styles.financeRow}>
                  <AppText variant="captionMedium" weight="600">{row.entityName}</AppText>
                  <AppText variant="caption" tone="muted">
                    {t('analytics.budgetUsed')}: {formatPercent(row.budgetUtilisationPct, language)} ·{' '}
                    {t('analytics.recovery')}: {formatPercent(row.recoveryPct, language)}
                  </AppText>
                </View>
              ))}
            </View>
          ) : undefined
        }
      />
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  listContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  card: { borderWidth: 1, padding: 14, gap: 6 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 8 },
  metricCell: { flex: 1, gap: 2 },
  financeRow: { gap: 2, marginTop: 4 },
  skeletons: { gap: 10 },
});
