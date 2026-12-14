import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createIdempotencyKey, resolveStableIdempotencyKey } from '@/core/api/idempotency';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore, sessionService } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import {
  RecurringTaskCreateRequest,
  TaskActionRequest,
  TaskBulkCreateRequest,
  TaskCreateRequest,
} from '@/contracts/models';
import { EligibleReviewersParams, TaskListParams, taskRepository } from '../repositories/task.repository';

const mutationIdempotencyKeys = new WeakMap<object, string>();

function invalidateTaskRelatedQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string
) {
  queryClient.invalidateQueries({ queryKey: queryKeys.tasks(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.employees(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.divisions(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(workspaceId) });
}

export const useInfiniteTasksQuery = (filters?: TaskListParams, pageSize: number = 20) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.taskList(organisationId, { ...filters, paginated: true, pageSize }),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: ({ pageParam }) =>
      taskRepository.getTasksPage({
        ...filters,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useTaskSummaryQuery = (filters?: TaskListParams, enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'summary',
      filters || {},
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => taskRepository.getTaskSummary(filters),
    enabled,
  });
};

export const useInfiniteReviewQueueQuery = (
  filters?: TaskListParams,
  pageSize: number = 20,
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'review-queue',
      { ...filters, paginated: true, pageSize },
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: ({ pageParam }) =>
      taskRepository.getReviewQueuePage({
        ...filters,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
  });
};

export const useReviewQueueSummaryQuery = (
  filters?: TaskListParams,
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'review-queue-summary',
      filters || {},
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => taskRepository.getReviewQueueSummary(filters),
    enabled,
  });
};

export const useTasksQuery = (filters?: TaskListParams, enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.taskList(organisationId, filters),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => taskRepository.getTasks(filters),
    enabled,
  });
};

export const useEligibleReviewersQuery = (
  params?: EligibleReviewersParams,
  enabled: boolean = true
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.tasks(organisationId),
      'eligible-reviewers',
      params || {},
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => taskRepository.getEligibleReviewers(params),
    enabled,
  });
};

export const useTaskDetailQuery = (taskId: string) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: queryKeys.taskDetail(organisationId, taskId, accountId, permissionGeneration),
    queryFn: () => taskRepository.getTaskById(taskId),
    enabled: !!taskId,
  });
};

export const useInfiniteTaskTimelineQuery = (
  taskId: string,
  enabled: boolean = true,
  pageSize: number = 20
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useInfiniteQuery({
    queryKey: queryKeys.taskTimeline(organisationId, taskId, accountId, permissionGeneration),
    queryFn: ({ pageParam }) =>
      taskRepository.getTaskTimelinePage(taskId, {
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!taskId && enabled,
  });
};

export const useInfiniteTaskCommentsQuery = (
  taskId: string,
  enabled: boolean = true,
  pageSize: number = 20
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useInfiniteQuery({
    queryKey: queryKeys.taskComments(organisationId, taskId, accountId, permissionGeneration),
    queryFn: ({ pageParam }) =>
      taskRepository.getTaskCommentsPage(taskId, {
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!taskId && enabled,
  });
};

export const useCreateTaskMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (req: TaskCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getSessionGeneration();
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_create');
      const result = await taskRepository.createTask(req, idempotencyKey);
      return { result, sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey };
    },
    onSuccess: ({ sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey }) => {
      if (
        useSessionStore.getState().organisationId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getSessionGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || organisationId);
      useFeedbackStore.getState().emit('task.assigned', {
        dedupeKey: idempotencyKey,
        sessionGeneration: sourceSessionGen,
        workspaceGeneration: sourceWorkspaceGen,
      });
    },
  });
};

export const useBulkCreateTasksMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (req: TaskBulkCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getSessionGeneration();
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_bulk');
      const result = await taskRepository.bulkCreateTasks(req, idempotencyKey);
      return { result, sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey };
    },
    onSuccess: ({ sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey }) => {
      if (
        useSessionStore.getState().organisationId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getSessionGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || organisationId);
      useFeedbackStore.getState().emit('task.assigned_bulk', {
        dedupeKey: idempotencyKey,
        sessionGeneration: sourceSessionGen,
        workspaceGeneration: sourceWorkspaceGen,
      });
    },
  });
};

export const useCreateRecurringTasksMutation = () => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (req: RecurringTaskCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_recur');
      const result = await taskRepository.createRecurringTasks(req, idempotencyKey);
      return { result, sourceWorkspaceId };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().organisationId !== sourceWorkspaceId) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || organisationId);
    },
  });
};

export interface TaskActionMutationVariables {
  req: TaskActionRequest;
  rowVersion: string;
  idempotencyKey?: string;
}

export const useTaskActionMutation = (taskId: string) => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  return useMutation({
    mutationFn: async (variables: TaskActionMutationVariables) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getSessionGeneration();
      const idempotencyKey =
        variables.idempotencyKey ||
        resolveStableIdempotencyKey(mutationIdempotencyKeys, variables, 'task_action');
      const result = await taskRepository.executeTaskAction(
        taskId,
        variables.req,
        variables.rowVersion,
        idempotencyKey
      );
      return {
        result,
        sourceWorkspaceId,
        sourceSessionGen,
        sourceWorkspaceGen,
        idempotencyKey,
        actionCode: variables.req.code,
      };
    },
    onSuccess: ({
      sourceWorkspaceId,
      sourceSessionGen,
      sourceWorkspaceGen,
      idempotencyKey,
      actionCode,
    }) => {
      if (
        useSessionStore.getState().organisationId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getSessionGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      const wsId = sourceWorkspaceId || organisationId;
      invalidateTaskRelatedQueries(queryClient, wsId);
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetailPrefix(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskTimelinePrefix(wsId, taskId) });

      if (actionCode === 'close') {
        useFeedbackStore.getState().emit('task.closed', {
          dedupeKey: idempotencyKey,
          sessionGeneration: sourceSessionGen,
          workspaceGeneration: sourceWorkspaceGen,
        });
      } else if (actionCode === 'block') {
        useFeedbackStore.getState().emit('task.hold', {
          dedupeKey: idempotencyKey,
          sessionGeneration: sourceSessionGen,
          workspaceGeneration: sourceWorkspaceGen,
        });
      } else if (actionCode === 'reopen') {
        useFeedbackStore.getState().emit('task.reopened', {
          dedupeKey: idempotencyKey,
          sessionGeneration: sourceSessionGen,
          workspaceGeneration: sourceWorkspaceGen,
        });
      }
    },
  });
};

export type AddTaskCommentVariables =
  | string
  | { content: string; idempotencyKey?: string };

export const useAddTaskCommentMutation = (taskId: string) => {
  const queryClient = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);

  const mutation = useMutation({
    mutationFn: async (variables: AddTaskCommentVariables) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getSessionGeneration();
      const content = typeof variables === 'string' ? variables : variables.content;
      const idempotencyKey =
        typeof variables === 'string'
          ? createIdempotencyKey('task_comment')
          : variables.idempotencyKey ||
          resolveStableIdempotencyKey(mutationIdempotencyKeys, variables, 'task_comment');
      const result = await taskRepository.addTaskComment(taskId, content, idempotencyKey);
      return { result, sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey };
    },
    onSuccess: ({ sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey }) => {
      if (
        useSessionStore.getState().organisationId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getSessionGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      const wsId = sourceWorkspaceId || organisationId;
      queryClient.invalidateQueries({ queryKey: queryKeys.taskCommentsPrefix(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetailPrefix(wsId, taskId) });
      useFeedbackStore.getState().emit('comment.posted', {
        dedupeKey: idempotencyKey,
        sessionGeneration: sourceSessionGen,
        workspaceGeneration: sourceWorkspaceGen,
      });
    },
  });

  // Wrap mutate/mutateAsync so every logical submission (including string inputs)
  // gets one stable Idempotency-Key reused across TanStack Query retries, while
  // separate intentional submissions receive distinct keys.
  const normalizeVariables = (variables: AddTaskCommentVariables) =>
    typeof variables === 'string'
      ? { content: variables, idempotencyKey: createIdempotencyKey('task_comment') }
      : {
        content: variables.content,
        idempotencyKey: variables.idempotencyKey || createIdempotencyKey('task_comment'),
      };

  return {
    ...mutation,
    mutate: (
      variables: AddTaskCommentVariables,
      options?: Parameters<typeof mutation.mutate>[1]
    ) => mutation.mutate(normalizeVariables(variables), options),
    mutateAsync: (
      variables: AddTaskCommentVariables,
      options?: Parameters<typeof mutation.mutateAsync>[1]
    ) => mutation.mutateAsync(normalizeVariables(variables), options),
  };
};
