import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { dashboardRepository } from '../repositories/dashboard.repository';
import { devMockAIInsightsProvider } from '../providers/aiInsights.provider';

export const useDashboardHomeQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  divisionId?: string | null
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const userId = useSessionStore((s) => s.user?.userId);

  return useQuery({
    queryKey: [...queryKeys.home(organisationId, period, userId), divisionId ?? 'all'],
    queryFn: () => dashboardRepository.getHomeDashboard(period, undefined, divisionId),
  });
};

export const useDashboardInsightsQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  divisionId?: string | null,
  enabled = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);

  return useQuery({
    queryKey: ['dashboard', 'insights', organisationId, period, divisionId ?? 'all'],
    queryFn: () =>
      devMockAIInsightsProvider.getInsights({
        organisationId,
        period,
        divisionId,
      }),
    enabled: enabled && Boolean(organisationId),
  });
};
