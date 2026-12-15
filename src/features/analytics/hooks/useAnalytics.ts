import { useQuery } from '@tanstack/react-query';
import { useSessionStore } from '@/engines/session/session.service';
import { analyticsRepository } from '../repositories/analytics.repository';

function useAnalyticsKey() {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return {
    organisationId,
    key: (...parts: string[]) => [
      'org', organisationId, 'analytics', ...parts, accountId, `perm:${permissionGeneration}`,
    ],
  };
}

export const useCompareAnalyticsQuery = (period: string) => {
  const { organisationId, key } = useAnalyticsKey();
  return useQuery({
    queryKey: key('compare', 'division', period),
    queryFn: () => analyticsRepository.getDivisionCompare(period),
    enabled: Boolean(organisationId),
  });
};

export const useTrendAnalyticsQuery = (period: string, divisionId?: string) => {
  const { organisationId, key } = useAnalyticsKey();
  return useQuery({
    queryKey: key('trends', period, divisionId ?? 'all'),
    queryFn: () => analyticsRepository.getTrends({ period, divisionId }),
    enabled: Boolean(organisationId),
  });
};
