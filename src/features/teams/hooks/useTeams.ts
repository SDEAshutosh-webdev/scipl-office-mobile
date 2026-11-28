import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { teamRepository } from '../repositories/team.repository';
import { TeamFilters } from '../types/team.types';

export const useTeamsQuery = (filters?: TeamFilters) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.teamList(activeWorkspaceId, filters),
    queryFn: () => teamRepository.getTeams(filters),
  });
};

export const useInfiniteTeamsQuery = (filters?: TeamFilters, limit: number = 20) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.teamList(activeWorkspaceId, { ...filters, paginated: true, limit }),
    queryFn: ({ pageParam }) =>
      teamRepository.getTeamsPage({
        ...filters,
        cursor: pageParam as string | undefined,
        limit,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useTeamDetailQuery = (id: string) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.teamDetail(activeWorkspaceId, id),
    queryFn: () => teamRepository.getTeamById(id),
    enabled: !!id,
  });
};
