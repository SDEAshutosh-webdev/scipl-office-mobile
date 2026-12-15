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
  assertTeamActionExecution,
  captureExecutionAuthSnapshot,
} from '@/features/masters/hooks/executionAuthGuard';
import type { TeamItem } from '@/contracts/models';
import type { CreateTeamDto, TeamDto, TeamQueryParams, UpdateTeamDto } from '@/contracts/teams';
import { teamRepository } from '../repositories/team.repository';
import { teamProjectKeys } from './teamProjectKeys';

export function useTeamsAuthScope() {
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

export function useTeamsListQuery(params: TeamQueryParams = {}, enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.teamList(
      organisationId,
      accountId,
      permissionGeneration,
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => teamRepository.listTeams(params, signal),
    enabled: enabled && isReady,
    placeholderData: keepPreviousData,
  });
}

export function useTeamsQuery(
  filters?: { divisionId?: string; query?: string },
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  const numericDiv = filters?.divisionId ? Number(filters.divisionId) : undefined;
  return useQuery({
    queryKey: teamProjectKeys.teamList(organisationId, accountId, permissionGeneration, {
      legacy: true,
      ...(filters || {}),
    }),
    queryFn: async ({ signal }): Promise<TeamItem[]> => {
      const paged = await teamRepository.listTeams(
        {
          pageNumber: 1,
          pageSize: 100,
          divisionId: numericDiv && Number.isFinite(numericDiv) ? numericDiv : undefined,
          searchTerm: filters?.query,
        },
        signal
      );
      return paged.items.map((t: TeamDto) => ({
        id: String(t.id),
        name: t.teamName,
        divisionId: String(t.divisionId),
        divisionName: t.divisionName,
        lead: { id: String(t.leadUserId), name: t.leadName },
        memberCount: t.memberCount,
        openTasksCount: t.activeWorkItemsCount,
      }));
    },
    enabled: enabled && isReady,
  });
}

export function useInfiniteTeamsQuery(
  params: Omit<TeamQueryParams, 'pageNumber'> = {},
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  const pageSize = params.pageSize ?? 20;
  return useInfiniteQuery({
    queryKey: teamProjectKeys.teamList(organisationId, accountId, permissionGeneration, {
      ...params,
      infinite: true,
      pageSize,
    }),
    queryFn: ({ pageParam, signal }) =>
      teamRepository.listTeams(
        { ...params, pageNumber: pageParam as number, pageSize },
        signal
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.hasNextPage ? lastPage.pageNumber + 1 : undefined,
    enabled: enabled && isReady,
  });
}

export function useMyTeamsQuery(enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.myTeams(organisationId, accountId, permissionGeneration),
    queryFn: ({ signal }) => teamRepository.getMyTeams(signal),
    enabled: enabled && isReady,
  });
}

export function useTeamDetailQuery(teamId: number | string | undefined, enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  const numericId = typeof teamId === 'string' ? Number(teamId) : teamId;
  const validId = typeof numericId === 'number' && Number.isFinite(numericId) && numericId > 0;

  return useQuery({
    queryKey: teamProjectKeys.teamDetail(
      organisationId,
      accountId,
      permissionGeneration,
      validId ? String(numericId) : 'none'
    ),
    queryFn: ({ signal }) => teamRepository.getTeamById(numericId as number, signal),
    enabled: enabled && isReady && validId,
  });
}

export function useCreateTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateTeamDto) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('create', snapshot);
      return { team: await teamRepository.createTeam(dto), snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.teamsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.teams.createdSuccess'),
        dedupeKey: 'workspace.teams.create',
      });
    },
  });
}

export function useUpdateTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dto }: { id: number; dto: UpdateTeamDto }) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('edit', snapshot);
      return { team: await teamRepository.updateTeam(id, dto), snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.teamsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.teams.updatedSuccess'),
        dedupeKey: 'workspace.teams.update',
      });
    },
  });
}

export function useDeleteTeamMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('delete', snapshot);
      await teamRepository.deleteTeam(id);
      return { id, snapshot };
    },
    onSuccess: ({ snapshot }) => {
      const current = useSessionStore.getState();
      if (snapshot.organisationId && current.accountId === snapshot.accountId) {
        void queryClient.invalidateQueries({
          queryKey: teamProjectKeys.teamsRoot(
            snapshot.organisationId,
            snapshot.accountId,
            snapshot.permissionGeneration
          ),
        });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('workspace.teams.deletedSuccess'),
        dedupeKey: 'workspace.teams.delete',
      });
    },
  });
}
