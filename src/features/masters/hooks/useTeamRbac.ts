import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin, isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import { assertMasterAdminExecution, assertSuperAdminExecution } from './executionAuthGuard';
import type {
  CreateTeamMemberRoleDto,
  TeamMemberRoleQueryParams,
  UpdateTeamMemberRoleDto,
  UpdateTeamRolePermissionsDto,
} from '@/contracts/teamRbac';
import { teamRbacRepository } from '../repositories/teamRbac.repository';
import { teamRbacKeys } from './teamRbacKeys';

function useTeamRbacAuthScope() {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);

  const canReadMasters =
    Boolean(organisationId) &&
    isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const isSuperAdmin =
    Boolean(organisationId) &&
    isAuthorizedSuperAdmin({ isAuthenticated, sessionSource, roleAssignments });

  return {
    isAuthenticated: Boolean(organisationId) && isAuthenticated && sessionSource === 'real',
    canReadMasters,
    isSuperAdmin,
    organisationId,
    accountId,
    permissionGeneration,
  };
}

export function useTeamMemberRolesListQuery(
  params: TeamMemberRoleQueryParams = {},
  enabled = true
) {
  const { canReadMasters, organisationId, accountId, permissionGeneration } =
    useTeamRbacAuthScope();

  return useQuery({
    queryKey: teamRbacKeys.teamMemberRoleList(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => teamRbacRepository.listTeamMemberRoles(params, signal),
    enabled: enabled && canReadMasters,
    placeholderData: keepPreviousData,
  });
}

export function useCreateTeamMemberRoleMutation() {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (dto: CreateTeamMemberRoleDto) => {
      assertMasterAdminExecution();
      return teamRbacRepository.createTeamMemberRole(dto);
    },
    onSuccess: () => {
      if (organisationId) {
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.teamMemberRoles(organisationId) });
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.taskRbac(organisationId) });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.teamRole.title'),
        dedupeKey: 'masters.teamRole.create',
      });
    },
  });
}

export function useUpdateTeamMemberRoleMutation() {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async ({ id, dto }: { id: number; dto: UpdateTeamMemberRoleDto }) => {
      assertMasterAdminExecution();
      return teamRbacRepository.updateTeamMemberRole(id, dto);
    },
    onSuccess: () => {
      if (organisationId) {
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.teamMemberRoles(organisationId) });
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.taskRbac(organisationId) });
        void queryClient.invalidateQueries({ queryKey: queryKeys.teams(organisationId) });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.teamRole.title'),
        dedupeKey: 'masters.teamRole.update',
      });
    },
  });
}

export function useDeleteTeamMemberRoleMutation() {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (id: number) => {
      assertMasterAdminExecution();
      await teamRbacRepository.deleteTeamMemberRole(id);
    },
    onSuccess: () => {
      if (organisationId) {
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.teamMemberRoles(organisationId) });
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.taskRbac(organisationId) });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.teamRole.title'),
        dedupeKey: 'masters.teamRole.delete',
      });
    },
  });
}

export function useTeamPermissionMatrixQuery(enabled = true) {
  const { canReadMasters, organisationId, accountId, permissionGeneration } =
    useTeamRbacAuthScope();

  return useQuery({
    queryKey: teamRbacKeys.taskRbacMatrix(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration
    ),
    queryFn: ({ signal }) => teamRbacRepository.getPermissionMatrix(signal),
    enabled: enabled && canReadMasters,
  });
}

export function useTaskSubScreensQuery(enabled = true) {
  const { canReadMasters, organisationId, accountId, permissionGeneration } =
    useTeamRbacAuthScope();

  return useQuery({
    queryKey: teamRbacKeys.taskRbacSubScreens(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration
    ),
    queryFn: ({ signal }) => teamRbacRepository.getSubScreens(signal),
    enabled: enabled && canReadMasters,
  });
}

export function useEffectiveTaskPermissionsQuery(
  params: { teamId?: number; userId?: number } = {},
  enabled = true
) {
  const { isAuthenticated, organisationId, accountId, permissionGeneration } =
    useTeamRbacAuthScope();

  return useQuery({
    queryKey: teamRbacKeys.taskRbacEffective(
      organisationId || 'none',
      accountId || 'anon',
      permissionGeneration,
      params.teamId,
      params.userId
    ),
    queryFn: ({ signal }) => teamRbacRepository.getEffectivePermissions(params, signal),
    enabled: enabled && isAuthenticated,
  });
}

export function useUpdateTeamRolePermissionsMutation() {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async ({
      roleId,
      dto,
    }: {
      roleId: number;
      dto: UpdateTeamRolePermissionsDto;
    }) => {
      assertSuperAdminExecution();
      return teamRbacRepository.updatePermissionsForRole(roleId, dto);
    },
    onSuccess: () => {
      if (organisationId) {
        void queryClient.invalidateQueries({ queryKey: teamRbacKeys.taskRbac(organisationId) });
      }
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.teamPermissions.saved'),
        dedupeKey: 'masters.teamPermissions.save',
      });
    },
  });
}
