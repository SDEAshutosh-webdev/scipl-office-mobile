import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore, sessionService } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin, isAuthorizedSuperAdmin, normalizeRoleIdentifier } from '@/contracts/backendAuth';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import { assertSuperAdminExecution } from './executionAuthGuard';
import type {
  CreateRoleDto,
  CreateScreenDto,
  RoleQueryParams,
  ScreenQueryParams,
  UpdateRoleDto,
  UpdateRoleScreenPermissionsDto,
  UpdateScreenDto,
  UpdateSingleScreenPermissionDto,
} from '@/contracts/rbac';
import { rbacRepository } from '../repositories/rbac.repository';

function useRbacAuthScope() {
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

  const currentRoleCodes = roleAssignments.map((r) => r.roleCode.trim().toUpperCase());

  return {
    canReadMasters,
    isSuperAdmin,
    organisationId,
    accountId,
    permissionGeneration,
    currentRoleCodes,
  };
}

async function refreshCurrentSessionIfAffected(
  affectedRoleCode: string | undefined,
  expectedGen: number,
  expectedAccountId: string
) {
  if (!affectedRoleCode) return;
  const currentState = useSessionStore.getState();
  const normalizedAffected = normalizeRoleIdentifier(affectedRoleCode);
  const hasAffectedRole = currentState.roleAssignments.some(
    (r) => normalizeRoleIdentifier(r.roleCode) === normalizedAffected
  );
  if (!hasAffectedRole) return;
  try {
    const freshProfile = await authRepository.fetchProfileWithToken();
    const latestState = useSessionStore.getState();
    if (
      sessionService.getSessionGeneration() !== expectedGen ||
      !latestState.isAuthenticated ||
      latestState.accountId !== expectedAccountId ||
      freshProfile.accountId !== expectedAccountId
    ) {
      return;
    }
    await latestState.replaceProfile(freshProfile);
  } catch {
    // Session store handles 401/revocation on subsequent requests if refresh fails
  }
}

// ============================================================================
// Role Hooks (/api/Roles)
// ============================================================================

export function useRolesListQuery(params: RoleQueryParams) {
  const scope = useRbacAuthScope();
  return useQuery({
    queryKey: queryKeys.rbacList(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'roles',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => rbacRepository.listRoles(params, signal),
    enabled: scope.canReadMasters,
    placeholderData: keepPreviousData,
  });
}

export function useCreateRoleMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: (dto: CreateRoleDto) => {
      assertSuperAdminExecution();
      return rbacRepository.createRole(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.role.createdSuccess'),
        dedupeKey: 'masters.role.create',
      });
    },
  });
}

export function useUpdateRoleMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateRoleDto }) => {
      assertSuperAdminExecution();
      return rbacRepository.updateRole(id, dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.role.updatedSuccess'),
        dedupeKey: 'masters.role.update',
      });
    },
  });
}

export function useDeleteRoleMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: (id: number) => {
      assertSuperAdminExecution();
      return rbacRepository.deleteRole(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.role.deletedSuccess'),
        dedupeKey: 'masters.role.delete',
      });
    },
  });
}

// ============================================================================
// Screen Hooks (/api/Screens)
// ============================================================================

export function useScreensListQuery(params: ScreenQueryParams) {
  const scope = useRbacAuthScope();
  return useQuery({
    queryKey: queryKeys.rbacList(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'screens',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => rbacRepository.listScreens(params, signal),
    enabled: scope.canReadMasters,
    placeholderData: keepPreviousData,
  });
}

export function useCreateScreenMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: (dto: CreateScreenDto) => {
      assertSuperAdminExecution();
      return rbacRepository.createScreen(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.screen.createdSuccess'),
        dedupeKey: 'masters.screen.create',
      });
    },
  });
}

export function useUpdateScreenMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateScreenDto }) => {
      assertSuperAdminExecution();
      return rbacRepository.updateScreen(id, dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.screen.updatedSuccess'),
        dedupeKey: 'masters.screen.update',
      });
    },
  });
}

export function useDeleteScreenMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: (id: number) => {
      assertSuperAdminExecution();
      return rbacRepository.deleteScreen(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.screen.deletedSuccess'),
        dedupeKey: 'masters.screen.delete',
      });
    },
  });
}

// ============================================================================
// Role-Screen Permission Hooks (/api/RoleScreenPermissions)
// ============================================================================

export function usePermissionMatrixQuery() {
  const scope = useRbacAuthScope();
  return useQuery({
    queryKey: queryKeys.rbacMatrix(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration
    ),
    queryFn: ({ signal }) => rbacRepository.getPermissionMatrix(signal),
    enabled: scope.isSuperAdmin,
  });
}

export function useRolePermissionsQuery(roleId: number | null) {
  const scope = useRbacAuthScope();
  return useQuery({
    queryKey: queryKeys.rbacRolePermissions(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      roleId ?? 0
    ),
    queryFn: ({ signal }) => rbacRepository.getPermissionsByRoleId(roleId!, signal),
    enabled: scope.isSuperAdmin && Boolean(roleId && roleId > 0),
  });
}

export function useUpdateRolePermissionsMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: ({
      roleId,
      dto,
    }: {
      roleId: number;
      roleCode?: string;
      dto: UpdateRoleScreenPermissionsDto;
    }) => {
      assertSuperAdminExecution();
      return rbacRepository.updateRolePermissions(roleId, dto);
    },
    onSuccess: async (updated, variables) => {
      const expectedGen = sessionService.getSessionGeneration();
      const expectedAccountId = useSessionStore.getState().accountId;
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      await refreshCurrentSessionIfAffected(
        updated.roleCode || variables.roleCode,
        expectedGen,
        expectedAccountId
      );
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.permissions.savedSuccess'),
        dedupeKey: 'masters.permissions.save',
      });
    },
  });
}

export function useUpdateSingleScreenPermissionMutation() {
  const queryClient = useQueryClient();
  const scope = useRbacAuthScope();
  return useMutation({
    mutationFn: ({
      roleId,
      screenId,
      dto,
    }: {
      roleId: number;
      screenId: number;
      roleCode?: string;
      dto: UpdateSingleScreenPermissionDto;
    }) => {
      assertSuperAdminExecution();
      return rbacRepository.updateSingleScreenPermission(roleId, screenId, dto);
    },
    onSuccess: async (updated, variables) => {
      const expectedGen = sessionService.getSessionGeneration();
      const expectedAccountId = useSessionStore.getState().accountId;
      await queryClient.invalidateQueries({
        queryKey: queryKeys.rbac(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      await refreshCurrentSessionIfAffected(
        updated.roleCode || variables.roleCode,
        expectedGen,
        expectedAccountId
      );
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.permissions.savedSuccess'),
        dedupeKey: 'masters.permissions.saveSingle',
      });
    },
  });
}
