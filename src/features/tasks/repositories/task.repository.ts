import { apiClient } from '@/core/api/client';
import { createIdempotencyKey } from '@/core/api/idempotency';
import { AppError } from '@/core/errors/AppError';
import {
  CursorPage,
  EligibleReviewerItem,
  RecurringTaskCreateRequest,
  ReviewQueueSummaryResponse,
  TaskActionRequest,
  TaskAttachment,
  TaskBulkCreateRequest,
  TaskComment,
  TaskCreateRequest,
  TaskItem,
  TaskSummaryResponse,
  TimelineEvent,
} from '@/contracts/models';
import { WorkflowStageCode, WorkflowTemplateCode } from '@/shared/workflow';

export interface EligibleReviewersParams {
  workflowTemplateCode?: WorkflowTemplateCode;
  stageCode?: WorkflowStageCode;
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  excludeEmployeeId?: string;
}

export interface TaskListParams {
  status?: string;
  priority?: string;
  assignedToId?: string;
  assignedById?: string;
  employeeId?: string;
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  period?: string;
  query?: string;
  from?: string;
  to?: string;
  timeZone?: string;
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

export interface PageCursorParams {
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

function normalizeCursorParams<T extends { pageSize?: number; limit?: number }>(
  params?: T
): Omit<T, 'limit'> | undefined {
  if (!params) return undefined;
  const { limit, pageSize, ...rest } = params;
  const resolvedPageSize = pageSize ?? limit;
  return {
    ...rest,
    ...(resolvedPageSize !== undefined ? { pageSize: resolvedPageSize } : {}),
  } as Omit<T, 'limit'>;
}

export class TaskRepository {
  public async getTasksPage(params?: TaskListParams): Promise<CursorPage<TaskItem>> {
    return apiClient.get<CursorPage<TaskItem>>('/tasks', {
      params: normalizeCursorParams(params),
    });
  }

  public async getTasks(params?: TaskListParams): Promise<TaskItem[]> {
    const page = await this.getTasksPage(params);
    return page.items;
  }

  public async getTaskSummary(params?: TaskListParams): Promise<TaskSummaryResponse> {
    const { cursor: _c, pageSize: _ps, limit: _l, ...filterParams } = params ?? {};
    return apiClient.get<TaskSummaryResponse>('/tasks/summary', {
      params: filterParams,
    });
  }

  public async getReviewQueuePage(params?: TaskListParams): Promise<CursorPage<TaskItem>> {
    return apiClient.get<CursorPage<TaskItem>>('/tasks/review-queue', {
      params: normalizeCursorParams(params),
    });
  }

  public async getReviewQueueSummary(
    params?: TaskListParams
  ): Promise<ReviewQueueSummaryResponse> {
    const { cursor: _c, pageSize: _ps, limit: _l, ...filterParams } = params ?? {};
    return apiClient.get<ReviewQueueSummaryResponse>('/tasks/review-queue/summary', {
      params: filterParams,
    });
  }

  public async getEligibleReviewers(
    params?: EligibleReviewersParams
  ): Promise<EligibleReviewerItem[]> {
    return apiClient.get<EligibleReviewerItem[]>('/tasks/eligible-reviewers', {
      params,
    });
  }

  public async getTaskAttachmentsPage(
    taskId: string,
    params?: { cursor?: string; pageSize?: number; limit?: number }
  ): Promise<CursorPage<TaskAttachment>> {
    return apiClient.get<CursorPage<TaskAttachment>>(`/tasks/${taskId}/attachments`, {
      params: normalizeCursorParams(params),
    });
  }

  public async uploadAttachment(meta: {
    name: string;
    sizeBytes: number;
    mimeType: string;
    localUri: string;
    sha256?: string;
    localId?: string;
  }): Promise<TaskAttachment> {
    return apiClient.post<TaskAttachment>('/attachments/upload', meta);
  }

  public async getTaskById(taskId: string): Promise<TaskItem> {
    return apiClient.get<TaskItem>(`/tasks/${taskId}`);
  }

  public async getTaskTimelinePage(
    taskId: string,
    params?: PageCursorParams
  ): Promise<CursorPage<TimelineEvent>> {
    return apiClient.get<CursorPage<TimelineEvent>>(`/tasks/${taskId}/timeline`, {
      params: normalizeCursorParams(params),
    });
  }

  public async getTaskCommentsPage(
    taskId: string,
    params?: PageCursorParams
  ): Promise<CursorPage<TaskComment>> {
    return apiClient.get<CursorPage<TaskComment>>(`/tasks/${taskId}/comments`, {
      params: normalizeCursorParams(params),
    });
  }

  public async createTask(req: TaskCreateRequest, idempotencyKey?: string): Promise<TaskItem> {
    return apiClient.post<TaskItem>('/tasks', req, {
      headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey('task_create') },
    });
  }

  public async bulkCreateTasks(
    req: TaskBulkCreateRequest,
    idempotencyKey?: string
  ): Promise<TaskItem[]> {
    return apiClient.post<TaskItem[]>('/tasks/bulk', req, {
      headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey('task_bulk') },
    });
  }

  public async createRecurringTasks(
    req: RecurringTaskCreateRequest,
    idempotencyKey?: string
  ): Promise<{ scheduleId: string; occurrencesGenerated: number }> {
    return apiClient.post<{ scheduleId: string; occurrencesGenerated: number }>(
      '/tasks/recurring',
      req,
      { headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey('task_recur') } }
    );
  }

  public async executeTaskAction(
    taskId: string,
    req: TaskActionRequest,
    rowVersion: string,
    idempotencyKey?: string
  ): Promise<TaskItem> {
    if (!rowVersion || !rowVersion.trim()) {
      throw new AppError({
        title: 'Precondition Required',
        status: 428,
        detail: 'Task rowVersion (If-Match) is required for task actions.',
      });
    }

    return apiClient.post<TaskItem>(`/tasks/${taskId}/actions`, req, {
      headers: {
        'Idempotency-Key': idempotencyKey || createIdempotencyKey('task_action'),
        'If-Match': rowVersion.trim(),
      },
    });
  }

  public async addTaskComment(
    taskId: string,
    content: string,
    idempotencyKey?: string
  ): Promise<TaskComment> {
    return apiClient.post<TaskComment>(
      `/tasks/${taskId}/comments`,
      { content },
      { headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey('task_comment') } }
    );
  }
}

export const taskRepository = new TaskRepository();
