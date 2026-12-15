import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { dashboardRepository, DashboardFilterQueryParams } from '../repositories/dashboard.repository';

export const useDashboardHomeQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  filters?: string | null | DashboardFilterQueryParams,
  enabled = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || s.user?.userId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  const normalized: DashboardFilterQueryParams =
    typeof filters === 'string' || filters === null || filters === undefined
      ? { divisionId: filters }
      : filters;

  return useQuery({
    queryKey: queryKeys.home(
      organisationId,
      period,
      accountId,
      permissionGeneration,
      normalized.divisionId,
      normalized.departmentId,
      normalized.teamId,
      normalized.projectId
    ),
    queryFn: () =>
      dashboardRepository.getHomeDashboard(period, undefined, {
        divisionId: normalized.divisionId,
      }),
    enabled: enabled && Boolean(organisationId && accountId),
  });
};
