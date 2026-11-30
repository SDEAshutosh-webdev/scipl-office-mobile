import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { dashboardRepository } from '../repositories/dashboard.repository';

export const useDashboardHomeQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today'
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const userId = useSessionStore((s) => s.user?.userId);

  return useQuery({
    queryKey: queryKeys.home(organisationId, period, userId),
    queryFn: () => dashboardRepository.getHomeDashboard(period),
  });
};
