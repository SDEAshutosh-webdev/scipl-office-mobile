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
import { teamRbacRepository } from '@/features/masters/repositories/teamRbac.repository';
import type {
  AssignableUserQueryParams,
  AssignTeamMemberDto,
  UpdateMemberRoleDto,
} from '@/contracts/teams';
import { teamRepository } from '../repositories/team.repository';
import { teamProjectKeys } from './teamProjectKeys';
import { useTeamsAuthScope } from './useTeams';

export function useTeamMembersQuery(teamId: number | string | undefined, enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  const numericId = typeof teamId === 'string' ? Number(teamId) : teamId;
  const validId = typeof numericId === 'number' && Number.isFinite(numericId) && numericId > 0;

  return useQuery({
    queryKey: teamProjectKeys.teamMembers(
      organisationId,
      accountId,
      permissionGeneration,
      validId ? String(numericId) : 'none'
    ),
    queryFn: ({ signal }) => teamRepository.getTeamMembers(numericId as number, signal),
    enabled: enabled && isReady && validId,
  });
}

export function useAssignableUsersQuery(
  params: AssignableUserQueryParams = {},
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.assignableUsers(
      organisationId,
      accountId,
      permissionGeneration,
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => teamRepository.getAssignableUsers(params, signal),
    enabled: enabled && isReady,
    placeholderData: keepPreviousData,
  });
}

export function useInfiniteAssignableUsersQuery(
  params: Omit<AssignableUserQueryParams, 'page'> = {},
  enabled = true
) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  const pageSize = params.pageSize ?? 20;
  return useInfiniteQuery({
    queryKey: teamProjectKeys.assignableUsers(organisationId, accountId, permissionGeneration, {
      ...params,
      infinite: true,
      pageSize,
    }),
    queryFn: ({ pageParam, signal }) =>
      teamRepository.getAssignableUsers(
        { ...params, page: pageParam as number, pageSize },
        signal
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.hasNextPage ? lastPage.pageNumber + 1 : undefined,
    enabled: enabled && isReady,
  });
}

export function useEligibleTeamMemberRolesQuery(enabled = true) {
  const { isReady, organisationId, accountId, permissionGeneration } = useTeamsAuthScope();
  return useQuery({
    queryKey: teamProjectKeys.eligibleMemberRoles(
      organisationId,
      accountId,
      permissionGeneration
    ),
    queryFn: async ({ signal }) => {
      const paged = await teamRbacRepository.listTeamMemberRoles(
        { pageNumber: 1, pageSize: 100, isActive: true },
        signal
      );
      return paged.items.filter((role) => role.isActive);
    },
    enabled: enabled && isReady,
  });
}

export function useAddTeamMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ teamId, dto }: { teamId: number; dto: AssignTeamMemberDto }) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('edit', snapshot);
      return { member: await teamRepository.addTeamMember(teamId, dto), snapshot };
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
        message: i18n.t('workspace.members.assignedSuccess'),
        dedupeKey: 'workspace.members.add',
      });
    },
  });
}

export function useUpdateTeamMemberRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      teamId,
      userId,
      dto,
    }: {
      teamId: number;
      userId: number;
      dto: UpdateMemberRoleDto;
    }) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('edit', snapshot);
      return {
        member: await teamRepository.updateTeamMemberRole(teamId, userId, dto),
        snapshot,
      };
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
        message: i18n.t('workspace.members.roleUpdatedSuccess'),
        dedupeKey: 'workspace.members.roleUpdate',
      });
    },
  });
}

export function useRemoveTeamMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ teamId, userId }: { teamId: number; userId: number }) => {
      const snapshot = captureExecutionAuthSnapshot();
      assertTeamActionExecution('edit', snapshot);
      await teamRepository.removeTeamMember(teamId, userId);
      return { teamId, userId, snapshot };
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
        message: i18n.t('workspace.members.removedSuccess'),
        dedupeKey: 'workspace.members.remove',
      });
    },
  });
}
