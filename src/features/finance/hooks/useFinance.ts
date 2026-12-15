import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { financeRepository } from '../repositories/finance.repository';

export function useFinancialCompareQuery(period: string) {
  const { organisationId, accountId, permissionGeneration, canSee } = useSessionStore();
  return useQuery({
    queryKey: queryKeys.financeCompare(organisationId, 'all', period, accountId, permissionGeneration),
    queryFn: () => financeRepository.getComparison(period),
    enabled: Boolean(organisationId) && canSee('finance.compare'),
  });
}

/** The trends endpoint has no period filter, so the series is the same for every period. */
export function useFinancialTrendsQuery(divisionId?: string) {
  const { organisationId, accountId, permissionGeneration, canSee } = useSessionStore();
  const scopeType = divisionId ? 'division' : 'organisation';
  return useQuery({
    queryKey: queryKeys.financeTrends(
      organisationId,
      scopeType,
      divisionId ?? organisationId,
      'all',
      accountId,
      permissionGeneration
    ),
    queryFn: () => financeRepository.getTrends(scopeType, divisionId),
    enabled: Boolean(organisationId) && canSee('finance.trends'),
  });
}
