import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ErrorState } from '@/design-system/components/ErrorState';
import type { FinanceScopeType, FinancialSummaryDto } from '@/contracts/finance';
import { useTranslation } from '@/i18n';
import { formatCompactCurrency, formatPercent } from '@/shared/utilities/formatting';
import { useFinancialSummaryQuery } from '../hooks/useFinance';

export interface ExecutiveFinancialCardProps {
  data?: FinancialSummaryDto;
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  errorMessage?: string;
  onRetry?: () => void;
}

export const ExecutiveFinancialCard: React.FC<ExecutiveFinancialCardProps> = ({
  data,
  isLoading,
  isError,
  error,
  errorMessage,
  onRetry,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  if (isLoading) {
    return <Skeleton height={116} />;
  }

  if (isError) {
    return (
      <ErrorState
        error={error}
        message={errorMessage || t('finance.loadError')}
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
          {t('finance.unavailableTitle')}
        </AppText>
        <AppText variant="caption" tone="muted">
          {data.availability === 'unavailable'
            ? t('finance.sourceUnavailable')
            : t('finance.noRecords')}
        </AppText>
      </View>
    );
  }

  const util = data.budgetUtilisationPct;
  const hasUtil = util !== null && util !== undefined && !Number.isNaN(util);

  return (
    <View
      accessible
      accessibilityLabel={t('finance.title')}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.headerRow}>
        <AppText variant="bodyMedium" weight="700">
          {t('finance.title')}
        </AppText>
      </View>

      <View style={styles.metricsGrid}>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            {t('finance.expenditure')}
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatCompactCurrency(data.aggregateSalaryExpenditure, data.currency, language)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            {t('finance.budgetUsed')}
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPercent(data.budgetUtilisationPct, language)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            {t('finance.recovery')}
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPercent(data.recoveryPct, language)}
          </AppText>
        </View>
        <View style={styles.metricCell}>
          <AppText variant="caption" tone="muted">
            {t('finance.staffCostShare')}
          </AppText>
          <AppText variant="bodyMedium" weight="700">
            {formatPercent(data.staffCostSharePct, language)}
          </AppText>
        </View>
      </View>

      {hasUtil ? (
        <ProgressBar
          progress={Math.min(100, Math.max(0, util))}
          color={util > 100 ? theme.danger : util > 90 ? theme.warning : theme.success}
        />
      ) : null}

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
}> = ({ scopeType, scopeId, period }) => {
  const query = useFinancialSummaryQuery(scopeType, scopeId, period, true);
  return (
    <ExecutiveFinancialCard
      data={query.data}
      isLoading={query.isLoading}
      isError={query.isError}
      error={query.error}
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
