import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { divisionRepository } from '../repositories/division.repository';

export const useDivisionsQuery = () => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.divisions(activeWorkspaceId),
    queryFn: () => divisionRepository.getDivisions(),
  });
};

export const useDivisionOverviewQuery = (
  divisionId: string,
  period: 'today' | 'week' | 'month' | 'custom' = 'today'
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.divisionDetail(activeWorkspaceId, divisionId, period),
    queryFn: () => divisionRepository.getDivisionOverview(divisionId, period),
    enabled: !!divisionId,
  });
};
