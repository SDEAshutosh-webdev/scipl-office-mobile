import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { dashboardRepository } from '../repositories/dashboard.repository';

export const useDashboardHomeQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today'
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  const userId = useSessionStore((s) => s.user?.userId);

  return useQuery({
    queryKey: queryKeys.home(activeWorkspaceId, period, userId),
    queryFn: () => dashboardRepository.getHomeDashboard(period),
  });
};
