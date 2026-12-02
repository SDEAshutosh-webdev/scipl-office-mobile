import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { CompareDimension, CompareEntityRow } from '@/contracts/models';
import { useCompareAnalyticsQuery } from '../hooks/useAnalytics';
import { useFinancialCompareQuery } from '@/features/finance/hooks/useFinance';
import { useSessionStore } from '@/engines/session/session.service';

function formatMetricValue(val: number | null | undefined, unit: '%' | 'count' | 'hrs'): string {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return '—';
  }
  return unit === '%' ? `${val}%` : unit === 'hrs' ? `${val} hrs` : `${val}`;
}

export const CompareScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const canCompareFinance = useSessionStore((s) => s.canSee('finance.compare'));
  const [dimension, setDimension] = useState<CompareDimension>('division');
  const [period, setPeriod] = useState<PeriodPreset>('month');

  const { data, isLoading, isError, error, refetch } = useCompareAnalyticsQuery(dimension, period);
  const financeCompare = useFinancialCompareQuery(dimension, period, canCompareFinance);

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <AppText variant="h1" weight="700">
              Compare
            </AppText>
            {data?.isProvisionalDevFixture ? (
              <Badge label="Dev Fixture" tone="warning" size="sm" />
            ) : null}
          </View>
          <SegmentedTabs
            tabs={[
              { key: 'division', label: 'Divisions' },
              { key: 'team', label: 'Teams' },
              { key: 'project', label: 'Projects' },
            ]}
            activeKey={dimension}
            onChange={(k) => setDimension(k as CompareDimension)}
          />
          <PeriodSelector selected={period} onSelect={setPeriod} />
          {data?.sourceLabel ? (
            <AppText variant="caption" tone="muted">
              {data.sourceLabel}
            </AppText>
          ) : null}
        </View>
      }
    >
      <FlatList<CompareEntityRow>
        data={data?.rows ?? []}
        keyExtractor={(item) => item.entityId}
        contentContainerStyle={styles.listContent}
        refreshing={isLoading}
        onRefresh={refetch}
        renderItem={({ item }) => (
          <View
            accessible
            accessibilityLabel={`${item.entityName} comparison metrics`}
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppText variant="bodyMedium" weight="700">
              {item.entityName}
            </AppText>
            {item.subtitle ? (
              <AppText variant="caption" tone="muted">
                {item.subtitle}
              </AppText>
            ) : null}
            <View style={styles.metricsRow}>
              {(data?.metricsCatalog ?? []).map((m) => (
                <View key={m.key} style={styles.metricCell}>
                  <AppText variant="caption" tone="muted">
                    {m.label}
                  </AppText>
                  <AppText variant="title" weight="700">
                    {formatMetricValue(item.metrics[m.key], m.unit)}
                  </AppText>
                  {m.targetValue !== null && m.targetValue !== undefined ? (
                    <AppText variant="caption" tone="secondary">
                      Target: {formatMetricValue(m.targetValue, m.unit)}
                    </AppText>
                  ) : null}
                </View>
              ))}
            </View>
          </View>
        )}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: 10 }}>
              <Skeleton height={88} />
              <Skeleton height={88} />
            </View>
          ) : isError ? (
            <ErrorState
              title="Compare unavailable"
              message={error instanceof Error ? error.message : 'Unable to load comparison metrics.'}
              onRetry={refetch}
            />
          ) : (
            <EmptyState
              title="No comparison data"
              description="No authorised units available for comparison in this period."
            />
          )
        }
        ListFooterComponent={
          canCompareFinance && financeCompare.data && financeCompare.data.rows.length > 0 ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                  marginTop: 10,
                },
              ]}
            >
              <View style={styles.titleRow}>
                <AppText variant="bodyMedium" weight="700">
                  Financial Comparison ({financeCompare.data.currency})
                </AppText>
                {financeCompare.data.isDevFixture ? (
                  <Badge label="Dev Fixture" tone="warning" size="sm" />
                ) : null}
              </View>
              {financeCompare.data.rows.map((row) => (
                <View key={row.entityId} style={styles.metricsRow}>
                  <View style={styles.metricCell}>
                    <AppText variant="captionMedium" weight="600">
                      {row.entityName}
                    </AppText>
                  </View>
                  <View style={styles.metricCell}>
                    <AppText variant="caption" tone="muted">
                      Budget: {formatMetricValue(row.budgetUtilisationPct, '%')}
                    </AppText>
                  </View>
                  <View style={styles.metricCell}>
                    <AppText variant="caption" tone="muted">
                      Recovery: {formatMetricValue(row.recoveryPct, '%')}
                    </AppText>
                  </View>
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
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  metricCell: {
    flex: 1,
    gap: 2,
  },
});
