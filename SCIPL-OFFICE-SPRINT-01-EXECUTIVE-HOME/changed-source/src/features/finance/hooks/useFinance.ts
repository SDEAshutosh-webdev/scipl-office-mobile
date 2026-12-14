import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { isPreviewEntityId } from '@/shared/preview/previewFlag';
import type { FinanceScopeType } from '@/contracts/finance';
import { financeRepository } from '../repositories/finance.repository';

export function useFinancialSummaryQuery(
  scopeType: FinanceScopeType = 'organisation',
  scopeId?: string,
  period: string = 'month',
  enabled: boolean = true
) {
  const { organisationId, user, permissionGeneration, canSee, sessionSource } = useSessionStore();
  const hasPermission = canSee('finance.view');
  const resolvedScopeId = scopeId ?? organisationId ?? 'org-scipl';

  return useQuery({
    queryKey: queryKeys.financeSummary(
      organisationId || 'org-scipl',
      scopeType,
      resolvedScopeId,
      period,
      user?.accountId || user?.employeeId,
      permissionGeneration
    ),
    queryFn: () =>
      financeRepository.getFinancialSummary({
        scopeType,
        scopeId: scopeId || undefined,
        period,
      }),
    enabled:
      enabled &&
      sessionSource !== 'dev_mock' &&
      !isPreviewEntityId(scopeId) &&
      Boolean(organisationId) &&
      hasPermission,
  });
}

export function useFinancialCompareQuery(
  dimension: 'division' | 'team' | 'project' = 'division',
  period: string = 'month',
  enabled: boolean = true
) {
  const { organisationId, user, permissionGeneration, canSee } = useSessionStore();
  const hasPermission = canSee('finance.compare');

  return useQuery({
    queryKey: queryKeys.financeCompare(
      organisationId || 'org-scipl',
      dimension,
      period,
      user?.accountId || user?.employeeId,
      permissionGeneration
    ),
    queryFn: () => financeRepository.getFinancialComparison({ dimension, period }),
    enabled: enabled && Boolean(organisationId) && hasPermission,
  });
}

export function useFinancialTrendsQuery(
  scopeType: FinanceScopeType = 'organisation',
  scopeId?: string,
  period: string = 'month',
  enabled: boolean = true
) {
  const { organisationId, user, permissionGeneration, canSee } = useSessionStore();
  const hasPermission = canSee('finance.trends');
  const resolvedScopeId = scopeId ?? organisationId ?? 'org-scipl';

  return useQuery({
    queryKey: queryKeys.financeTrends(
      organisationId || 'org-scipl',
      scopeType,
      resolvedScopeId,
      period,
      user?.accountId || user?.employeeId,
      permissionGeneration
    ),
    queryFn: () =>
      financeRepository.getFinancialTrends({
        scopeType,
        scopeId: scopeId || undefined,
        period,
      }),
    enabled: enabled && Boolean(organisationId) && hasPermission,
  });
}
