import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { teamRepository } from '../repositories/team.repository';
import { TeamFilters } from '../types/team.types';

export const useTeamsQuery = (filters?: TeamFilters) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.teamList(organisationId, filters),
    queryFn: () => teamRepository.getTeams(filters),
  });
};

export const useInfiniteTeamsQuery = (filters?: TeamFilters, pageSize: number = 20) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useInfiniteQuery({
    queryKey: queryKeys.teamList(organisationId, { ...filters, paginated: true, pageSize }),
    queryFn: ({ pageParam }) =>
      teamRepository.getTeamsPage({
        ...filters,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useTeamDetailQuery = (id: string) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.teamDetail(organisationId, id),
    queryFn: () => teamRepository.getTeamById(id),
    enabled: !!id,
  });
};
