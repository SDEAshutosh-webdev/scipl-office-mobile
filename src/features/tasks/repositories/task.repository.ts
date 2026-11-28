import { apiClient } from '@/core/api/client';
import {
  CursorPage,
  RecurringTaskCreateRequest,
  TaskActionRequest,
  TaskBulkCreateRequest,
  TaskComment,
  TaskCreateRequest,
  TaskItem,
  TimelineEvent,
} from '@/contracts/models';

export interface TaskListParams {
  status?: string;
  priority?: string;
  assignedToId?: string;
  assignedById?: string;
  query?: string;
  cursor?: string;
  limit?: number;
}

export interface PageCursorParams {
  cursor?: string;
  limit?: number;
}

export class TaskRepository {
  public async getTasksPage(params?: TaskListParams): Promise<CursorPage<TaskItem>> {
    return apiClient.get<CursorPage<TaskItem>>('/tasks', { params });
  }

  public async getTasks(params?: TaskListParams): Promise<TaskItem[]> {
    const page = await this.getTasksPage(params);
    return page.items;
  }

  public async getTaskById(taskId: string): Promise<TaskItem> {
    return apiClient.get<TaskItem>(`/tasks/${taskId}`);
  }

  public async getTaskTimelinePage(
    taskId: string,
    params?: PageCursorParams
  ): Promise<CursorPage<TimelineEvent>> {
    return apiClient.get<CursorPage<TimelineEvent>>(`/tasks/${taskId}/timeline`, { params });
  }

  public async getTaskCommentsPage(
    taskId: string,
    params?: PageCursorParams
  ): Promise<CursorPage<TaskComment>> {
    return apiClient.get<CursorPage<TaskComment>>(`/tasks/${taskId}/comments`, { params });
  }

  public async createTask(req: TaskCreateRequest): Promise<TaskItem> {
    return apiClient.post<TaskItem>('/tasks', req);
  }

  public async bulkCreateTasks(req: TaskBulkCreateRequest): Promise<TaskItem[]> {
    return apiClient.post<TaskItem[]>('/tasks/bulk', req);
  }

  public async createRecurringTasks(
    req: RecurringTaskCreateRequest
  ): Promise<{ scheduleId: string; occurrencesGenerated: number }> {
    return apiClient.post<{ scheduleId: string; occurrencesGenerated: number }>(
      '/tasks/recurring',
      req
    );
  }

  public async executeTaskAction(taskId: string, req: TaskActionRequest): Promise<TaskItem> {
    return apiClient.post<TaskItem>(`/tasks/${taskId}/actions`, req);
  }

  public async addTaskComment(taskId: string, content: string): Promise<TaskComment> {
    return apiClient.post<TaskComment>(`/tasks/${taskId}/comments`, { content });
  }
}

export const taskRepository = new TaskRepository();
