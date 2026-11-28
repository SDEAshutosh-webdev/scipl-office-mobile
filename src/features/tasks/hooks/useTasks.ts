import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import {
  RecurringTaskCreateRequest,
  TaskActionRequest,
  TaskBulkCreateRequest,
  TaskCreateRequest,
} from '@/contracts/models';
import { TaskListParams, taskRepository } from '../repositories/task.repository';

function invalidateTaskRelatedQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  workspaceId: string
) {
  queryClient.invalidateQueries({ queryKey: queryKeys.tasks(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.employees(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.divisions(workspaceId) });
  queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(workspaceId) });
}

export const useInfiniteTasksQuery = (filters?: TaskListParams, limit: number = 20) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskList(activeWorkspaceId, { ...filters, paginated: true, limit }),
    queryFn: ({ pageParam }) =>
      taskRepository.getTasksPage({
        ...filters,
        cursor: pageParam as string | undefined,
        limit,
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
  limit: number = 20
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskTimeline(activeWorkspaceId, taskId),
    queryFn: ({ pageParam }) =>
      taskRepository.getTaskTimelinePage(taskId, {
        cursor: pageParam as string | undefined,
        limit,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!taskId && enabled,
  });
};

export const useInfiniteTaskCommentsQuery = (
  taskId: string,
  enabled: boolean = true,
  limit: number = 20
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.taskComments(activeWorkspaceId, taskId),
    queryFn: ({ pageParam }) =>
      taskRepository.getTaskCommentsPage(taskId, {
        cursor: pageParam as string | undefined,
        limit,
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
      const result = await taskRepository.createTask(req);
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

export const useBulkCreateTasksMutation = () => {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: TaskBulkCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await taskRepository.bulkCreateTasks(req);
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

export const useCreateRecurringTasksMutation = () => {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: RecurringTaskCreateRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await taskRepository.createRecurringTasks(req);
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

export const useTaskActionMutation = (taskId: string) => {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (req: TaskActionRequest) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await taskRepository.executeTaskAction(taskId, req);
      return { result, sourceWorkspaceId };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId) {
        return;
      }
      const wsId = sourceWorkspaceId || activeWorkspaceId;
      invalidateTaskRelatedQueries(queryClient, wsId);
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetail(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskTimeline(wsId, taskId) });
    },
  });
};

export const useAddTaskCommentMutation = (taskId: string) => {
  const queryClient = useQueryClient();
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);

  return useMutation({
    mutationFn: async (content: string) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await taskRepository.addTaskComment(taskId, content);
      return { result, sourceWorkspaceId };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId) {
        return;
      }
      const wsId = sourceWorkspaceId || activeWorkspaceId;
      queryClient.invalidateQueries({ queryKey: queryKeys.taskComments(wsId, taskId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.taskDetail(wsId, taskId) });
    },
  });
};
