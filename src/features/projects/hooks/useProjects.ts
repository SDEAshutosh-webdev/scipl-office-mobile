import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { projectRepository } from '../repositories/project.repository';
import { ProjectFilters } from '../types/project.types';

export const useProjectsQuery = (filters?: ProjectFilters) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.projectList(activeWorkspaceId, filters),
    queryFn: () => projectRepository.getProjects(filters),
  });
};

export const useInfiniteProjectsQuery = (filters?: ProjectFilters, limit: number = 20) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.projectList(activeWorkspaceId, { ...filters, paginated: true, limit }),
    queryFn: ({ pageParam }) =>
      projectRepository.getProjectsPage({
        ...filters,
        cursor: pageParam as string | undefined,
        limit,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useProjectDetailQuery = (id: string) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.projectDetail(activeWorkspaceId, id),
    queryFn: () => projectRepository.getProjectById(id),
    enabled: !!id,
  });
};
