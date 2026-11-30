import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { projectRepository } from '../repositories/project.repository';
import { ProjectFilters } from '../types/project.types';

export const useProjectsQuery = (filters?: ProjectFilters) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.projectList(organisationId, filters),
    queryFn: () => projectRepository.getProjects(filters),
  });
};

export const useInfiniteProjectsQuery = (filters?: ProjectFilters, pageSize: number = 20) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useInfiniteQuery({
    queryKey: queryKeys.projectList(organisationId, { ...filters, paginated: true, pageSize }),
    queryFn: ({ pageParam }) =>
      projectRepository.getProjectsPage({
        ...filters,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useProjectDetailQuery = (id: string) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.projectDetail(organisationId, id),
    queryFn: () => projectRepository.getProjectById(id),
    enabled: !!id,
  });
};
