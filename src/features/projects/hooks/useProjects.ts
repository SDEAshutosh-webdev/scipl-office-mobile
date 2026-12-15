import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import {
  assertProjectActionExecution,
  captureExecutionAuthSnapshot,
} from '@/features/masters/hooks/executionAuthGuard';
import { taskConfigRepository } from '@/features/masters/repositories/taskConfig.repository';
import { teamProjectKeys } from '@/features/teams/hooks/teamProjectKeys';
import type { ProjectItem } from '@/contracts/models';
import type {
  CreateWorkProjectDto,
  UpdateWorkProjectDto,
  WorkProjectDto,
  WorkProjectQueryParams,
} from '@/contracts/projects';
import { projectRepository } from '../repositories/project.repository';

function useProjectsAuthScope() {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  return {
    isReady: Boolean(organisationId) && isAuthenticated && sessionSource === 'real',
    organisationId: organisationId || 'none',
    accountId: accountId || 'anon',
    permissionGeneration,
  };
}

export function useProjectsListQuery(
  params: WorkProjectQueryParams = {},
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } =
    useProjectsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.projectList(
      organisationId,
      accountId,
      permissionGeneration,
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => projectRepository.listProjects(params, signal),
    enabled: enabled && isReady,
    placeholderData: keepPreviousData,
  });
}

export function useInfiniteProjectsQuery(
  params: Omit<WorkProjectQueryParams, 'pageNumber'> = {},
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } =
    useProjectsAuthScope();
  const pageSize = params.pageSize ?? 20;
  return useInfiniteQuery({
    queryKey: teamProjectKeys.projectList(organisationId, accountId, permissionGeneration, {
      ...params,
      infinite: true,
      pageSize,
    }),
    queryFn: ({ pageParam, signal }) =>
      projectRepository.listProjects(
        { ...params, pageNumber: pageParam as number, pageSize },
        signal
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.hasNextPage ? lastPage.pageNumber + 1 : undefined,
    enabled: enabled && isReady,
  });
}

export function useProjectsQuery(enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } =
    useProjectsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.projectList(organisationId, accountId, permissionGeneration, {
      legacy: true,
    }),
    queryFn: async ({ signal }): Promise<ProjectItem[]> => {
      const paged = await projectRepository.listProjects(
        { pageNumber: 1, pageSize: 100 },
        signal
      );
      return paged.items.map((p: WorkProjectDto) => ({
        id: String(p.id),
        name: p.projectName,
        divisionId: String(p.divisionId),
        divisionName: p.divisionName,
        manager: {
          id: String(p.projectManagerUserId ?? ''),
          name: p.projectManagerName ?? '—',
        },
        memberCount: null,
        completionPercentage: p.progressPercentage,
      }));
    },
    enabled: enabled && isReady,
  });
}

export function useProjectDetailQuery(
  projectId: number | string | undefined,
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } =
    useProjectsAuthScope();
  const numericId = typeof projectId === 'string' ? Number(projectId) : projectId;
  const validId = typeof numericId === 'number' && Number.isFinite(numericId) && numericId > 0;

  return useQuery({
    queryKey: teamProjectKeys.projectDetail(
      organisationId,
      accountId,
      permissionGeneration,
      validId ? String(numericId) : 'none'
    ),
    queryFn: ({ signal }) => projectRepository.getProjectById(numericId as number, signal),
    enabled: enabled && isReady && validId,
  });
}

export function useProjectWorkStatusesQuery(enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } =
    useProjectsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.projectStatuses(
      organisationId,
      accountId,
      permissionGeneration
    ),
    queryFn: async ({ signal }) => {
      const paged = await taskConfigRepository.workStatuses.list(
        { pageNumber: 1, pageSize: 100, scopeType: 'PROJECT', isActive: true },
        signal
      );
      return paged.items.filter(
        (s) => s.isActive && s.scopeType.toUpperCase() === 'PROJECT'
      );
    },
    enabled: enabled && isReady,
  });
}

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateWorkProjectDto) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertProjectActionExecution('create', snapshot);
      return { project: await projectRepository.createProject(dto), snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.projectsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.projects.createdSuccess'),
        dedupeKey: 'workspace.projects.create',
      });
    },
  });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dto }: { id: number; dto: UpdateWorkProjectDto }) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertProjectActionExecution('edit', snapshot);
      return { project: await projectRepository.updateProject(id, dto), snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.projectsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.projects.updatedSuccess'),
        dedupeKey: 'workspace.projects.update',
      });
    },
  });
}

export function useDeleteProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertProjectActionExecution('delete', snapshot);
      await projectRepository.deleteProject(id);
      return { id, snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.projectsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.projects.deletedSuccess'),
        dedupeKey: 'workspace.projects.delete',
      });
    },
  });
}
