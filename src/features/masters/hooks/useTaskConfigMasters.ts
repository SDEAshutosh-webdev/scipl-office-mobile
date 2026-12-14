import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import { assertMasterAdminExecution } from './executionAuthGuard';
import {
  taskConfigRepository,
  type CatalogCrudRepository,
} from '../repositories/taskConfig.repository';

type TaskConfigEntity =
  | 'workStatuses'
  | 'workItemTypes'
  | 'workPriorities'
  | 'workSeverities'
  | 'workDependencyTypes'
  | 'workHistoryChangeTypes';

function useTaskConfigAuthScope() {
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

type TranslationKey = Parameters<typeof i18n.t>[0];

function createCatalogHooks<
  TDto,
  TCreate,
  TUpdate,
  TParams extends BaseQueryParameters = BaseQueryParameters,
>(
  entity: TaskConfigEntity,
  repo: CatalogCrudRepository<TDto, TCreate, TUpdate, TParams>,
  keys: {
    created: TranslationKey;
    updated: TranslationKey;
    deleted: TranslationKey;
  }
) {
  async function invalidateTaskConfigAndCatalogs(
    queryClient: ReturnType<typeof useQueryClient>,
    scope: ReturnType<typeof useTaskConfigAuthScope>
  ) {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.taskConfig(
          scope.organisationId,
          scope.accountId,
          scope.permissionGeneration
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.taskCatalogs(
          scope.organisationId,
          scope.accountId,
          scope.permissionGeneration
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks(scope.organisationId),
      }),
    ]);
  }

  return {
    useListQuery: (params: TParams) => {
      const scope = useTaskConfigAuthScope();
      return useQuery({
        queryKey: queryKeys.taskConfigList(
          scope.organisationId,
          scope.accountId,
          scope.permissionGeneration,
          entity,
          params as Record<string, unknown>
        ),
        queryFn: ({ signal }) => repo.list(params, signal),
        enabled: scope.authorized,
        placeholderData: keepPreviousData,
      });
    },

    useCreateMutation: () => {
      const queryClient = useQueryClient();
      const scope = useTaskConfigAuthScope();
      return useMutation({
        mutationFn: (dto: TCreate) => {
          assertMasterAdminExecution();
          return repo.create(dto);
        },
        onSuccess: async () => {
          await invalidateTaskConfigAndCatalogs(queryClient, scope);
          useFeedbackStore.getState().emit('task.assigned', {
            message: i18n.t(keys.created),
            dedupeKey: `masters.${entity}.create`,
          });
        },
      });
    },

    useUpdateMutation: () => {
      const queryClient = useQueryClient();
      const scope = useTaskConfigAuthScope();
      return useMutation({
        mutationFn: ({ id, dto }: { id: number; dto: TUpdate }) => {
          assertMasterAdminExecution();
          return repo.update(id, dto);
        },
        onSuccess: async () => {
          await invalidateTaskConfigAndCatalogs(queryClient, scope);
          useFeedbackStore.getState().emit('task.assigned', {
            message: i18n.t(keys.updated),
            dedupeKey: `masters.${entity}.update`,
          });
        },
      });
    },

    useDeleteMutation: () => {
      const queryClient = useQueryClient();
      const scope = useTaskConfigAuthScope();
      return useMutation({
        mutationFn: (id: number) => {
          assertMasterAdminExecution();
          return repo.remove(id);
        },
        onSuccess: async () => {
          await invalidateTaskConfigAndCatalogs(queryClient, scope);
          useFeedbackStore.getState().emit('task.assigned', {
            message: i18n.t(keys.deleted),
            dedupeKey: `masters.${entity}.delete`,
          });
        },
      });
    },
  };
}

export const workStatusHooks = createCatalogHooks(
  'workStatuses',
  taskConfigRepository.workStatuses,
  {
    created: 'masters.workStatus.createdSuccess',
    updated: 'masters.workStatus.updatedSuccess',
    deleted: 'masters.workStatus.deletedSuccess',
  }
);

export const workItemTypeHooks = createCatalogHooks(
  'workItemTypes',
  taskConfigRepository.workItemTypes,
  {
    created: 'masters.workItemType.createdSuccess',
    updated: 'masters.workItemType.updatedSuccess',
    deleted: 'masters.workItemType.deletedSuccess',
  }
);

export const workPriorityHooks = createCatalogHooks(
  'workPriorities',
  taskConfigRepository.workPriorities,
  {
    created: 'masters.workPriority.createdSuccess',
    updated: 'masters.workPriority.updatedSuccess',
    deleted: 'masters.workPriority.deletedSuccess',
  }
);

export const workSeverityHooks = createCatalogHooks(
  'workSeverities',
  taskConfigRepository.workSeverities,
  {
    created: 'masters.workSeverity.createdSuccess',
    updated: 'masters.workSeverity.updatedSuccess',
    deleted: 'masters.workSeverity.deletedSuccess',
  }
);

export const workDependencyTypeHooks = createCatalogHooks(
  'workDependencyTypes',
  taskConfigRepository.workDependencyTypes,
  {
    created: 'masters.workDependencyType.createdSuccess',
    updated: 'masters.workDependencyType.updatedSuccess',
    deleted: 'masters.workDependencyType.deletedSuccess',
  }
);

export const workHistoryChangeTypeHooks = createCatalogHooks(
  'workHistoryChangeTypes',
  taskConfigRepository.workHistoryChangeTypes,
  {
    created: 'masters.workHistoryChangeType.createdSuccess',
    updated: 'masters.workHistoryChangeType.updatedSuccess',
    deleted: 'masters.workHistoryChangeType.deletedSuccess',
  }
);
