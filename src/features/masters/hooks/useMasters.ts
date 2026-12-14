import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import type {
  CreateDepartmentDto,
  CreateDivisionDto,
  CreateMunicipalCorporationDto,
  MunicipalCorporationQueryParams,
  UpdateDepartmentDto,
  UpdateDivisionDto,
  UpdateMunicipalCorporationDto,
} from '@/contracts/masters';
import { mastersRepository } from '../repositories/masters.repository';
import { assertMasterAdminExecution } from './executionAuthGuard';

function useMastersAuthScope() {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);

  const authorized =
    Boolean(organisationId) &&
    isAuthorizedMasterAdmin({
      isAuthenticated,
      sessionSource,
      roleAssignments,
    });

  return {
    authorized,
    organisationId,
    accountId,
    permissionGeneration,
  };
}

// ============================================================================
// Division Hooks
// ============================================================================

export function useDivisionsListQuery(params: BaseQueryParameters) {
  const scope = useMastersAuthScope();
  return useQuery({
    queryKey: queryKeys.mastersList(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'divisions',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => mastersRepository.listDivisions(params, signal),
    enabled: scope.authorized,
    placeholderData: keepPreviousData,
  });
}

export function useDivisionLookupQuery(searchTerm: string = '', enabled: boolean = true) {
  const scope = useMastersAuthScope();
  const params: BaseQueryParameters = {
    pageNumber: 1,
    pageSize: 50,
    isActive: true,
    searchTerm: searchTerm.trim() || undefined,
  };
  return useQuery({
    queryKey: queryKeys.mastersLookup(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'divisions',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => mastersRepository.listDivisions(params, signal),
    enabled: scope.authorized && enabled,
    staleTime: 60_000,
  });
}

export function useCreateDivisionMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (dto: CreateDivisionDto) => {
      assertMasterAdminExecution();
      return mastersRepository.createDivision(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.division.createdSuccess'),
        dedupeKey: 'masters.division.create',
      });
    },
  });
}

export function useUpdateDivisionMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateDivisionDto }) => {
      assertMasterAdminExecution();
      return mastersRepository.updateDivision(id, dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.division.updatedSuccess'),
        dedupeKey: 'masters.division.update',
      });
    },
  });
}

export function useDeleteDivisionMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (id: number) => {
      assertMasterAdminExecution();
      return mastersRepository.deleteDivision(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.division.deletedSuccess'),
        dedupeKey: 'masters.division.delete',
      });
    },
  });
}

// ============================================================================
// Department Hooks
// ============================================================================

export function useDepartmentsListQuery(params: BaseQueryParameters) {
  const scope = useMastersAuthScope();
  return useQuery({
    queryKey: queryKeys.mastersList(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'departments',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => mastersRepository.listDepartments(params, signal),
    enabled: scope.authorized,
    placeholderData: keepPreviousData,
  });
}

export function useCreateDepartmentMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (dto: CreateDepartmentDto) => {
      assertMasterAdminExecution();
      return mastersRepository.createDepartment(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.department.createdSuccess'),
        dedupeKey: 'masters.department.create',
      });
    },
  });
}

export function useUpdateDepartmentMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateDepartmentDto }) => {
      assertMasterAdminExecution();
      return mastersRepository.updateDepartment(id, dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.department.updatedSuccess'),
        dedupeKey: 'masters.department.update',
      });
    },
  });
}

export function useDeleteDepartmentMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (id: number) => {
      assertMasterAdminExecution();
      return mastersRepository.deleteDepartment(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.department.deletedSuccess'),
        dedupeKey: 'masters.department.delete',
      });
    },
  });
}

// ============================================================================
// Municipal Corporation Hooks
// ============================================================================

export function useMunicipalCorporationsListQuery(params: MunicipalCorporationQueryParams) {
  const scope = useMastersAuthScope();
  return useQuery({
    queryKey: queryKeys.mastersList(
      scope.organisationId,
      scope.accountId,
      scope.permissionGeneration,
      'municipalCorporations',
      params as Record<string, unknown>
    ),
    queryFn: ({ signal }) => mastersRepository.listMunicipalCorporations(params, signal),
    enabled: scope.authorized,
    placeholderData: keepPreviousData,
  });
}

export function useCreateMunicipalCorporationMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (dto: CreateMunicipalCorporationDto) => {
      assertMasterAdminExecution();
      return mastersRepository.createMunicipalCorporation(dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.municipalCorporation.createdSuccess'),
        dedupeKey: 'masters.mc.create',
      });
    },
  });
}

export function useUpdateMunicipalCorporationMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: UpdateMunicipalCorporationDto }) => {
      assertMasterAdminExecution();
      return mastersRepository.updateMunicipalCorporation(id, dto);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.municipalCorporation.updatedSuccess'),
        dedupeKey: 'masters.mc.update',
      });
    },
  });
}

export function useDeleteMunicipalCorporationMutation() {
  const queryClient = useQueryClient();
  const scope = useMastersAuthScope();

  return useMutation({
    mutationFn: (id: number) => {
      assertMasterAdminExecution();
      return mastersRepository.deleteMunicipalCorporation(id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.masters(scope.organisationId, scope.accountId, scope.permissionGeneration),
      });
      useFeedbackStore.getState().emit('task.assigned', {
        message: i18n.t('masters.municipalCorporation.deletedSuccess'),
        dedupeKey: 'masters.mc.delete',
      });
    },
  });
}
