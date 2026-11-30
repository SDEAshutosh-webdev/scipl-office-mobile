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
import { TaskListParams, taskRepository } from '../repositories/task.repository';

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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskList(activeWorkspaceId, { ...filters, paginated: true, pageSize }),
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

export const useTasksQuery = (filters?: TaskListParams) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.taskList(activeWorkspaceId, filters),
    queryFn: () => taskRepository.getTasks(filters),
  });
};

export const useTaskDetailQuery = (taskId: string) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.taskDetail(activeWorkspaceId, taskId),
    queryFn: () => taskRepository.getTaskById(taskId),
    enabled: !!taskId,
  });
};

export const useInfiniteTaskTimelineQuery = (
  taskId: string,
  enabled: boolean = true,
  pageSize: number = 20
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskTimeline(activeWorkspaceId, taskId),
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskComments(activeWorkspaceId, taskId),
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: TaskCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getWorkspaceGeneration();
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_create');
      const result = await taskRepository.createTask(req, idempotencyKey);
      return { result, sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey };
    },
    onSuccess: ({ sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey }) => {
      if (
        useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getWorkspaceGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || activeWorkspaceId);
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: TaskBulkCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getWorkspaceGeneration();
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_bulk');
      const result = await taskRepository.bulkCreateTasks(req, idempotencyKey);
      return { result, sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey };
    },
    onSuccess: ({ sourceWorkspaceId, sourceSessionGen, sourceWorkspaceGen, idempotencyKey }) => {
      if (
        useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getWorkspaceGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || activeWorkspaceId);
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: RecurringTaskCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const idempotencyKey = resolveStableIdempotencyKey(mutationIdempotencyKeys, req, 'task_recur');
      const result = await taskRepository.createRecurringTasks(req, idempotencyKey);
      return { result, sourceWorkspaceId };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId) {
        return;
      }
      invalidateTaskRelatedQueries(queryClient, sourceWorkspaceId || activeWorkspaceId);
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (variables: TaskActionMutationVariables) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getWorkspaceGeneration();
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
        useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getWorkspaceGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      const wsId = sourceWorkspaceId || activeWorkspaceId;
      invalidateTaskRelatedQueries(queryClient, wsId);
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetail(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskTimeline(wsId, taskId) });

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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  const mutation = useMutation({
    mutationFn: async (variables: AddTaskCommentVariables) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourceWorkspaceGen = sessionService.getWorkspaceGeneration();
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
        useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        sessionService.getWorkspaceGeneration() !== sourceWorkspaceGen
      ) {
        return;
      }
      const wsId = sourceWorkspaceId || activeWorkspaceId;
      queryClient.invalidateQueries({ queryKey: queryKeys.taskComments(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetail(wsId, taskId) });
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
