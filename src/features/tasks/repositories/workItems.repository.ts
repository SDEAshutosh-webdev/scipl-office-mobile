import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import { createIdempotencyKey } from '@/core/api/idempotency';
import type {
  AddWorkItemCommentRequest,
  AssignDeveloperDto,
  AssignLeadDto,
  CloseTaskDto,
  CompleteTaskDto,
  CreateChecklistDto,
  CreateWorkItemDependencyDto,
  CreateWorkItemDto,
  ForwardToTesterDto,
  RejectLeadReviewDto,
  ReopenTaskDto,
  SubmitToLeadDto,
  UpdateChecklistTitleDto,
  UpdateProgressDto,
  UpdateWorkItemDto,
  WorkItemCatalogsDto,
  WorkItemChecklistDto,
  WorkItemCommentDto,
  WorkItemDependencyDto,
  WorkItemDetailDto,
  WorkItemListDto,
  WorkItemQueryParams,
} from '@/contracts/workItems';

function buildWorkItemQuery(params?: WorkItemQueryParams): Record<string, unknown> {
  if (!params) return {};
  return {
    ...(params.projectId !== undefined ? { ProjectId: params.projectId } : {}),
    ...(params.teamId !== undefined ? { TeamId: params.teamId } : {}),
    ...(params.statusId !== undefined ? { StatusId: params.statusId } : {}),
    ...(params.statusCode ? { StatusCode: params.statusCode } : {}),
    ...(params.itemTypeId !== undefined ? { ItemTypeId: params.itemTypeId } : {}),
    ...(params.priorityId !== undefined ? { PriorityId: params.priorityId } : {}),
    ...(params.assigneeUserId !== undefined ? { AssigneeUserId: params.assigneeUserId } : {}),
    ...(params.leadUserId !== undefined ? { LeadUserId: params.leadUserId } : {}),
    ...(params.testerUserId !== undefined ? { TesterUserId: params.testerUserId } : {}),
    ...(params.pageNumber !== undefined ? { PageNumber: params.pageNumber } : {}),
    ...(params.pageSize !== undefined ? { PageSize: params.pageSize } : {}),
    ...(params.searchTerm ? { SearchTerm: params.searchTerm } : {}),
    ...(params.sortBy ? { SortBy: params.sortBy } : {}),
    ...(params.sortDescending !== undefined ? { SortDescending: params.sortDescending } : {}),
    ...(params.isActive !== undefined ? { IsActive: params.isActive } : {}),
  };
}

export class WorkItemsRepository {
  public async getCatalogs(): Promise<WorkItemCatalogsDto> {
    const raw = await apiClient.get<unknown>('/api/WorkItems/catalogs');
    const data = unwrapApiResponse<Partial<WorkItemCatalogsDto>>(raw);
    return {
      itemTypes: data.itemTypes ?? [],
      priorities: data.priorities ?? [],
      severities: data.severities ?? [],
      statuses: data.statuses ?? [],
      dependencyTypes: data.dependencyTypes ?? [],
    };
  }

  public async getWorkItems(params?: WorkItemQueryParams): Promise<WorkItemListDto[]> {
    const raw = await apiClient.get<unknown>('/api/WorkItems', {
      params: buildWorkItemQuery(params),
    });
    const data = unwrapApiResponse<WorkItemListDto[] | { items?: WorkItemListDto[] }>(raw);
    return Array.isArray(data) ? data : data?.items ?? [];
  }

  public async getWorkItemById(id: number): Promise<WorkItemDetailDto> {
    const raw = await apiClient.get<unknown>(`/api/WorkItems/${id}`);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async createWorkItem(
    dto: CreateWorkItemDto,
    idempotencyKey?: string
  ): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>('/api/WorkItems', dto, {
      headers: { 'Idempotency-Key': idempotencyKey || createIdempotencyKey('workitem_create') },
    });
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async updateWorkItem(id: number, dto: UpdateWorkItemDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.put<unknown>(`/api/WorkItems/${id}`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async deleteWorkItem(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/WorkItems/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  public async assignLead(id: number, dto: AssignLeadDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/assign-lead`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async assignDeveloper(id: number, dto: AssignDeveloperDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/start`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async updateProgress(id: number, dto: UpdateProgressDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.put<unknown>(`/api/WorkItems/${id}/progress`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async submitReview(id: number, dto: SubmitToLeadDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/submit-review`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async rejectReview(id: number, dto: RejectLeadReviewDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/reject-review`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async forwardQa(id: number, dto: ForwardToTesterDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/forward-qa`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async reopenTask(id: number, dto: ReopenTaskDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/reopen`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async completeTask(id: number, dto: CompleteTaskDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/complete`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async closeTask(id: number, dto: CloseTaskDto): Promise<WorkItemDetailDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${id}/close`, dto);
    return unwrapApiResponse<WorkItemDetailDto>(raw);
  }

  public async createChecklist(
    workItemId: number,
    dto: CreateChecklistDto
  ): Promise<WorkItemChecklistDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${workItemId}/checklists`, dto);
    return unwrapApiResponse<WorkItemChecklistDto>(raw);
  }

  public async toggleChecklist(
    checklistId: number,
    isCompleted: boolean
  ): Promise<WorkItemChecklistDto> {
    const raw = await apiClient.put<unknown>(
      `/api/WorkItems/checklists/${checklistId}/toggle`,
      isCompleted,
      { headers: { 'Content-Type': 'application/json' } }
    );
    return unwrapApiResponse<WorkItemChecklistDto>(raw);
  }

  public async updateChecklistTitle(
    checklistId: number,
    dto: UpdateChecklistTitleDto
  ): Promise<WorkItemChecklistDto> {
    const raw = await apiClient.put<unknown>(`/api/WorkItems/checklists/${checklistId}`, dto);
    return unwrapApiResponse<WorkItemChecklistDto>(raw);
  }

  public async deleteChecklist(checklistId: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/WorkItems/checklists/${checklistId}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  public async getDependencies(workItemId: number): Promise<WorkItemDependencyDto[]> {
    const raw = await apiClient.get<unknown>(`/api/WorkItems/${workItemId}/dependencies`);
    return unwrapApiResponse<WorkItemDependencyDto[]>(raw);
  }

  public async createDependency(
    workItemId: number,
    dto: CreateWorkItemDependencyDto
  ): Promise<WorkItemDependencyDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${workItemId}/dependencies`, dto);
    return unwrapApiResponse<WorkItemDependencyDto>(raw);
  }

  public async deleteDependency(dependencyId: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/WorkItems/dependencies/${dependencyId}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  public async getComments(workItemId: number): Promise<WorkItemCommentDto[]> {
    const raw = await apiClient.get<unknown>(`/api/WorkItems/${workItemId}/pdr-comments`);
    return unwrapApiResponse<WorkItemCommentDto[]>(raw);
  }

  public async addComment(
    workItemId: number,
    dto: AddWorkItemCommentRequest
  ): Promise<WorkItemCommentDto> {
    const raw = await apiClient.post<unknown>(`/api/WorkItems/${workItemId}/pdr-comments`, dto);
    return unwrapApiResponse<WorkItemCommentDto>(raw);
  }
}

export const workItemsRepository = new WorkItemsRepository();
