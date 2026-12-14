import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ErrorState } from '@/design-system/components/ErrorState';
import type { FinanceScopeType, FinancialSummaryDto } from '@/contracts/finance';
import { useFinancialSummaryQuery } from '../hooks/useFinance';

export interface ExecutiveFinancialCardProps {
  data?: FinancialSummaryDto;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

function formatLakhs(amount: number | null, currency: string): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  const lakhs = amount / 100000;
  return `${currency === 'INR' ? '₹' : `${currency} `}${lakhs.toFixed(1)}L`;
}

function formatPct(value: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return `${value}%`;
}

export const ExecutiveFinancialCard: React.FC<ExecutiveFinancialCardProps> = ({
  data,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}) => {
  const { theme, radius } = useAppTheme();

  if (isLoading) {
    return <Skeleton height={116} />;
  }

  if (isError) {
    return (
      <ErrorState
        message={errorMessage || 'Unable to load aggregate financial summary.'}
        onRetry={onRetry}
      />
    );
  }

  if (!data || data.availability === 'restricted') {
    return null;
  }

  if (data.availability === 'unavailable' || data.availability === 'missing') {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
        ]}
      >
        <AppText variant="bodyMedium" weight="700">
          Aggregate Financial Insights
        </AppText>
        <AppText variant="caption" tone="muted">
          {data.availability === 'unavailable'
            ? 'Financial reporting source is currently unavailable.'
            : 'No aggregate financial figures recorded for this scope and period.'}
        </AppText>
      </View>
    );
  }

  const util = data.budgetUtilisationPct ?? 0;

  return (
    <View
      accessible
      accessibilityLabel="Aggregate executive financial summary"
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.headerRow}>
        <AppText variant="bodyMedium" weight="700">
          Executive Financial Summary
        </AppText>
        {data.isDevFixture ? <Badge label="Dev Fixture" tone="warning" size="sm" /> : null}
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            Salary Spend
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatLakhs(data.aggregateSalaryExpenditure, data.currency)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            Budget Used
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPct(data.budgetUtilisationPct)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            Recovery
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPct(data.recoveryPct)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            Staff Share
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPct(data.staffCostSharePct)}
          </AppText>
        </View>
      </View>

      <ProgressBar
        progress={Math.min(100, Math.max(0, util))}
        color={util > 100 ? theme.danger : util > 90 ? theme.warning : theme.success}
      />

      <AppText variant="caption" tone="muted">
        {data.sourceLabel}
      </AppText>
    </View>
  );
};

export const ExecutiveFinancialSection: React.FC<{
  scopeType: FinanceScopeType;
  scopeId?: string;
  period: string;
  previewData?: FinancialSummaryDto;
}> = ({ scopeType, scopeId, period, previewData }) => {
  const query = useFinancialSummaryQuery(scopeType, scopeId, period, !previewData);
  return (
    <ExecutiveFinancialCard
      data={previewData ?? query.data}
      isLoading={previewData ? false : query.isLoading}
      isError={previewData ? false : query.isError}
      errorMessage={query.error instanceof Error ? query.error.message : undefined}
      onRetry={query.refetch}
    />
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricCell: {
    minWidth: '22%',
    gap: 2,
  },
});
