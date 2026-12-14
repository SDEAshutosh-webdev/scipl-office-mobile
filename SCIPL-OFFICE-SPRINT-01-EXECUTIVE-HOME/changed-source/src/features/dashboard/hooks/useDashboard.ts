import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { isPreviewEntityId } from '@/shared/preview/previewFlag';
import { dashboardRepository } from '../repositories/dashboard.repository';
import { aiInsightsProvider } from '../providers/aiInsights.provider';

export const useDashboardHomeQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  divisionId?: string | null,
  enabled = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || s.user?.userId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const sessionSource = useSessionStore((s) => s.sessionSource);

  return useQuery({
    queryKey: queryKeys.home(
      organisationId,
      period,
      accountId,
      permissionGeneration,
      divisionId
    ),
    queryFn: () => dashboardRepository.getHomeDashboard(period, undefined, divisionId),
    enabled:
      enabled &&
      sessionSource !== 'dev_mock' &&
      !isPreviewEntityId(divisionId) &&
      Boolean(organisationId && accountId),
  });
};

export const useDashboardInsightsQuery = (
  period: 'today' | 'week' | 'month' | 'custom' = 'today',
  divisionId?: string | null,
  enabled = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || s.user?.userId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const sessionSource = useSessionStore((s) => s.sessionSource);

  return useQuery({
    queryKey: [
      'dashboard',
      'insights',
      organisationId,
      accountId || 'anon',
      `perm:${permissionGeneration}`,
      { period, divisionId: divisionId ?? 'all' },
    ],
    queryFn: () =>
      aiInsightsProvider.getInsights({
        organisationId,
        period,
        divisionId,
      }),
    enabled:
      enabled &&
      sessionSource !== 'dev_mock' &&
      !isPreviewEntityId(divisionId) &&
      Boolean(organisationId && accountId),
  });
};
