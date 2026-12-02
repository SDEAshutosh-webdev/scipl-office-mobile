import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useTrendAnalyticsQuery } from '../hooks/useAnalytics';
import { useFinancialTrendsQuery } from '@/features/finance/hooks/useFinance';
import { useSessionStore } from '@/engines/session/session.service';

export const TrendsScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const canViewFinanceTrends = useSessionStore((s) => s.canSee('finance.trends'));
  const [period, setPeriod] = useState<PeriodPreset>('week');
  const [divisionId, setDivisionId] = useState<string | undefined>(undefined);

  const { data: homeData } = useDashboardHomeQuery('today', null);
  const authorisedDivisions = homeData?.divisions ?? [];

  const { data, isLoading, isError, error, refetch } = useTrendAnalyticsQuery(period, divisionId);
  const financeTrends = useFinancialTrendsQuery(
    divisionId ? 'division' : 'organisation',
    divisionId,
    period,
    canViewFinanceTrends
  );

  const validValues = (data?.points ?? [])
    .map((p) => p.value)
    .filter((v): v is number => v !== null && v !== undefined);
  const avgValue =
    validValues.length > 0
      ? Math.round(validValues.reduce((a, b) => a + b, 0) / validValues.length)
      : null;

  return (
    <ScreenLayout>
      <View style={styles.container}>
        <View style={styles.titleRow}>
          <AppText variant="h1" weight="700">
            Trends
          </AppText>
          {data?.isProvisionalDevFixture ? (
            <Badge label="Dev Fixture" tone="warning" size="sm" />
          ) : null}
        </View>

        <PeriodSelector selected={period} onSelect={setPeriod} />

        {authorisedDivisions.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            <Pressable
              onPress={() => setDivisionId(undefined)}
              style={[
                styles.chip,
                {
                  backgroundColor: !divisionId ? theme.primary : theme.surface,
                  borderColor: !divisionId ? theme.primary : theme.border,
                  borderRadius: radius.full,
                },
              ]}
            >
              <AppText
                variant="captionMedium"
                color={!divisionId ? '#FFFFFF' : theme.textMuted}
                weight={!divisionId ? '700' : '500'}
              >
                All Divisions
              </AppText>
            </Pressable>
            {authorisedDivisions.map((div) => {
              const active = divisionId === div.id;
              return (
                <Pressable
                  key={div.id}
                  onPress={() => setDivisionId(active ? undefined : div.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText
                    variant="captionMedium"
                    color={active ? '#FFFFFF' : theme.textMuted}
                    weight={active ? '700' : '500'}
                  >
                    {div.name}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {isLoading && !data ? (
          <View style={{ gap: 10 }}>
            <Skeleton height={140} />
            <Skeleton height={80} />
          </View>
        ) : isError ? (
          <ErrorState
            title="Trends unavailable"
            message={error instanceof Error ? error.message : 'Unable to load trend series.'}
            onRetry={refetch}
          />
        ) : !data || data.points.length === 0 ? (
          <EmptyState
            title="No historical trend points"
            description="No recorded trend data is available for the selected period."
          />
        ) : (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <AppText variant="bodyMedium" weight="700">
                {data.metricLabel} ({data.unit})
              </AppText>
              <AppText variant="captionMedium" tone="secondary">
                Avg: {avgValue !== null ? `${avgValue}${data.unit}` : '—'}
              </AppText>
            </View>
            {data.targetLabel ? (
              <AppText variant="caption" tone="muted">
                {data.targetLabel}
              </AppText>
            ) : null}
            <View style={styles.seriesList}>
              {data.points.map((pt) => (
                <View
                  key={pt.label}
                  accessible
                  accessibilityLabel={`${pt.label}: ${pt.value !== null ? `${pt.value}${data.unit}` : 'Unavailable'}`}
                  style={styles.pointRow}
                >
                  <View style={styles.pointLabelRow}>
                    <AppText variant="captionMedium" weight="600">
                      {pt.label}
                    </AppText>
                    <AppText variant="captionMedium" weight="700">
                      {pt.value !== null ? `${pt.value}${data.unit}` : '—'}
                    </AppText>
                  </View>
                  <ProgressBar
                    progress={pt.value !== null ? Math.max(0, Math.min(100, pt.value)) : 0}
                    color={pt.value !== null && pt.target && pt.value >= pt.target ? theme.success : theme.primary}
                  />
                </View>
              ))}
            </View>
            <AppText variant="caption" tone="muted" style={{ marginTop: 6 }}>
              {data.sourceLabel}
            </AppText>
          </View>
        )}

        {canViewFinanceTrends && financeTrends.data && financeTrends.data.points.length > 0 ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <AppText variant="bodyMedium" weight="700">
                Financial Trends ({financeTrends.data.currency})
              </AppText>
              {financeTrends.data.isDevFixture ? (
                <Badge label="Dev Fixture" tone="warning" size="sm" />
              ) : null}
            </View>
            <View style={styles.seriesList}>
              {financeTrends.data.points.map((pt) => (
                <View key={pt.label} style={styles.pointRow}>
                  <View style={styles.pointLabelRow}>
                    <AppText variant="caption" tone="muted">
                      {pt.label}
                    </AppText>
                    <AppText variant="captionMedium" weight="700">
                      {pt.budgetUtilisationPct !== null ? `${pt.budgetUtilisationPct}% budget` : '—'}
                    </AppText>
                  </View>
                  <ProgressBar
                    progress={
                      pt.budgetUtilisationPct !== null
                        ? Math.max(0, Math.min(100, pt.budgetUtilisationPct))
                        : 0
                    }
                    color={
                      pt.budgetUtilisationPct !== null && pt.budgetUtilisationPct > 100
                        ? theme.danger
                        : theme.primary
                    }
                  />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  seriesList: {
    gap: 10,
    marginTop: 4,
  },
  pointRow: {
    gap: 4,
  },
  pointLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
