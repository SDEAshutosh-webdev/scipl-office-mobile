import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { sessionService, useSessionStore } from '@/engines/session/session.service';

function isCurrentAdminScope(capturedGen: number, capturedOrgId: string): boolean {
  const s = useSessionStore.getState();
  return (
    s.isAuthenticated &&
    s.organisationId === capturedOrgId &&
    sessionService.getSessionGeneration() === capturedGen
  );
}
import { adminRepository } from '../repositories/admin.repository';
import {
  AdminEmployeeOnboardRequest,
  AdminOrgUnitUpsertRequest,
  AppConfigSettings,
  AssignScopedRoleRequest,
  CreateCustomRoleRequest,
  CreateDelegationRequest,
} from '../types/admin.types';

export const useAuditLogsQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.adminAuditLogs(organisationId), accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getAuditLogs(),
    enabled,
  });
};

export const useRoleDelegationsQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.adminDelegations(organisationId), accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getRoleDelegations(),
    enabled,
  });
};

export const useCapabilityMatrixQuery = () => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.adminCapabilityMatrix(organisationId), accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getCapabilityMatrix(),
  });
};

export const useAdminDepartmentsQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.admin(organisationId), 'departments', accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getDepartments(),
    enabled,
  });
};

export const useUpsertOrgUnitMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: async (req: AdminOrgUnitUpsertRequest) => {
      const gen = sessionService.getSessionGeneration();
      const res = await adminRepository.upsertOrgUnit(req);
      return { res, gen };
    },
    onSuccess: ({ gen }) => {
      if (!isCurrentAdminScope(gen, organisationId)) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.divisions(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.teams(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.projects(organisationId) });
    },
  });
};

export const useDeleteOrgUnitMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: ({ unitType, id }: { unitType: AdminOrgUnitUpsertRequest['unitType']; id: string }) =>
      adminRepository.deleteOrgUnit(unitType, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.divisions(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.teams(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.projects(organisationId) });
    },
  });
};

export const useAdminEmployeesQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.admin(organisationId), 'employees', accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getAdminEmployees(),
    enabled,
  });
};

export const useOnboardEmployeeMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (req: AdminEmployeeOnboardRequest) => adminRepository.onboardEmployee(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.employees(organisationId) });
    },
  });
};

export const useSetEmployeeActivationMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: ({ employeeId, isActive }: { employeeId: string; isActive: boolean }) =>
      adminRepository.setEmployeeActivation(employeeId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.employees(organisationId) });
    },
  });
};

export const useCustomRolesQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.admin(organisationId), 'roles', accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getCustomRoles(),
    enabled,
  });
};

export const useGrantableCatalogQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.admin(organisationId), 'grantable-catalog', accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getGrantableCatalog(),
    enabled,
  });
};

export const useCreateCustomRoleMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (req: CreateCustomRoleRequest) => adminRepository.createCustomRole(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useToggleCustomRoleStatusMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: ({ roleId, isActive }: { roleId: string; isActive: boolean }) =>
      adminRepository.toggleCustomRoleStatus(roleId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useAssignScopedRoleMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (req: AssignScopedRoleRequest) => adminRepository.assignScopedRole(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useRevokeScopedRoleMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (req: AssignScopedRoleRequest) => adminRepository.revokeScopedRole(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useCreateDelegationMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (req: CreateDelegationRequest) => adminRepository.createDelegation(req),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useRevokeDelegationMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: (delegationId: string) => adminRepository.revokeDelegation(delegationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};

export const useAppConfigQuery = (enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [...queryKeys.admin(organisationId), 'config', accountId, `perm:${permissionGeneration}`],
    queryFn: () => adminRepository.getAppConfig(),
    enabled,
  });
};

export const useUpdateAppConfigMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  return useMutation({
    mutationFn: async (
      patch: Partial<Omit<AppConfigSettings, 'organisationId' | 'updatedAtUtc' | 'updatedBy'>>
    ) => {
      const gen = sessionService.getSessionGeneration();
      const res = await adminRepository.updateAppConfig(patch);
      return { res, gen };
    },
    onSuccess: ({ gen }) => {
      if (!isCurrentAdminScope(gen, organisationId)) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.admin(organisationId) });
    },
  });
};
