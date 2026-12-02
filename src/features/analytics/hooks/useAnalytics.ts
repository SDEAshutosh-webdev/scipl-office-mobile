import { useQuery } from '@tanstack/react-query';
import { CompareDimension } from '@/contracts/models';
import { useSessionStore } from '@/engines/session/session.service';
import { analyticsRepository } from '../repositories/analytics.repository';

export const useCompareAnalyticsQuery = (
  dimension: CompareDimension = 'division',
  period: string = 'month',
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: ['org', organisationId, 'analytics', 'compare', dimension, period, accountId, `perm:${permissionGeneration}`],
    queryFn: () => analyticsRepository.getCompare({ dimension, period }),
    enabled,
  });
};

export const useTrendAnalyticsQuery = (
  period: string = 'week',
  divisionId?: string,
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: ['org', organisationId, 'analytics', 'trends', period, divisionId ?? 'all', accountId, `perm:${permissionGeneration}`],
    queryFn: () => analyticsRepository.getTrends({ period, divisionId }),
    enabled,
  });
};
