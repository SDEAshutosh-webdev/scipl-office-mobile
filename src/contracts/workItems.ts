import type { BaseQueryParameters } from '@/core/api/backendEnvelope';
export { createWorkItemSchema, mapWorkItemListToTaskItem } from './workItemMappers';
export * from './workItemWorkflow';

export interface WorkItemTypeCatalogDto {
  id: number;
  typeCode: string | null;
  typeName: string | null;
  description?: string | null;
  iconName?: string | null;
  colorHex?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface WorkPriorityCatalogDto {
  id: number;
  priorityCode: string | null;
  priorityName: string | null;
  priorityLevel: number;
  colorHex?: string | null;
  isActive: boolean;
}

export interface WorkSeverityCatalogDto {
  id: number;
  severityCode: string | null;
  severityName: string | null;
  severityLevel: number;
  colorHex?: string | null;
  isActive: boolean;
}

export interface WorkStatusCatalogDto {
  id: number;
  statusCode: string | null;
  statusName: string | null;
  scopeType?: string | null;
  category?: string | null;
  colorHex?: string | null;
  displayOrder: number;
  isInitialState: boolean;
  isClosedState: boolean;
  description?: string | null;
}

export interface WorkDependencyTypeCatalogDto {
  id: number;
  dependencyTypeCode: string | null;
  dependencyTypeName: string | null;
  description?: string | null;
}

export interface WorkItemCatalogsDto {
  itemTypes: WorkItemTypeCatalogDto[];
  priorities: WorkPriorityCatalogDto[];
  severities: WorkSeverityCatalogDto[];
  statuses: WorkStatusCatalogDto[];
  dependencyTypes: WorkDependencyTypeCatalogDto[];
}

export interface WorkItemChecklistDto {
  id: number;
  workItemId: number;
  title: string | null;
  isCompleted: boolean;
  completedByUserId?: number | null;
  completedByName?: string | null;
  completedDate?: string | null;
  displayOrder: number;
}

export interface WorkItemDependencyDto {
  id: number;
  predecessorItemId: number;
  predecessorItemKey?: string | null;
  predecessorTitle?: string | null;
  predecessorStatusCode?: string | null;
  predecessorStatusName?: string | null;
  successorItemId: number;
  successorItemKey?: string | null;
  successorTitle?: string | null;
  successorStatusCode?: string | null;
  successorStatusName?: string | null;
  dependencyTypeId: number;
  dependencyTypeCode?: string | null;
  dependencyTypeName?: string | null;
  notes?: string | null;
}

export interface WorkItemHistoryDto {
  id: number;
  changedByUserId?: number | null;
  changedByName?: string | null;
  changeTypeCode?: string | null;
  changeTypeName?: string | null;
  fieldName?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  changeNote?: string | null;
  changedDate: string;
}

export interface WorkItemCommentDto {
  id: number;
  workItemId: number;
  authorUserId: number;
  authorName?: string | null;
  body?: string | null;
  createdDate: string;
}

export interface WorkItemListDto {
  id: number;
  projectId: number;
  projectKey?: string | null;
  itemKey?: string | null;
  title?: string | null;
  itemTypeId: number;
  typeCode?: string | null;
  typeName?: string | null;
  statusId: number;
  statusCode?: string | null;
  statusName?: string | null;
  category?: string | null;
  colorHex?: string | null;
  priorityId: number;
  priorityCode?: string | null;
  priorityName?: string | null;
  priorityLevel: number;
  teamId?: number | null;
  teamName?: string | null;
  assigneeUserId?: number | null;
  assigneeName?: string | null;
  leadUserId?: number | null;
  leadName?: string | null;
  testerUserId?: number | null;
  testerName?: string | null;
  dueDate: string;
  reopenCount: number;
  isBlocked: boolean;
}

export interface WorkItemDetailDto {
  id: number;
  projectId: number;
  projectKey?: string | null;
  projectName?: string | null;
  parentWorkItemId?: number | null;
  parentItemKey?: string | null;
  itemKey?: string | null;
  itemTypeId: number;
  typeCode?: string | null;
  typeName?: string | null;
  title?: string | null;
  description?: string | null;
  acceptanceCriteria?: string | null;
  statusId: number;
  statusCode?: string | null;
  statusName?: string | null;
  statusCategory?: string | null;
  statusColorHex?: string | null;
  priorityId: number;
  priorityCode?: string | null;
  priorityName?: string | null;
  severityId?: number | null;
  severityCode?: string | null;
  severityName?: string | null;
  estimatedHours?: number | null;
  actualHours?: number | null;
  targetQuantity?: number | null;
  completedQuantity?: number | null;
  teamId?: number | null;
  teamName?: string | null;
  managerUserId?: number | null;
  managerName?: string | null;
  leadUserId?: number | null;
  leadName?: string | null;
  assigneeUserId?: number | null;
  assigneeName?: string | null;
  testerUserId?: number | null;
  testerName?: string | null;
  reporterUserId: number;
  reporterName?: string | null;
  isLeadOwnTask: boolean;
  reopenCount: number;
  leadReviewCount: number;
  testingCycleCount: number;
  startDate?: string | null;
  dueDate: string;
  submittedToLeadDate?: string | null;
  forwardedToTesterDate?: string | null;
  lastReopenedDate?: string | null;
  lastReopenedByUserId?: number | null;
  lastReopenedByName?: string | null;
  reopenReason?: string | null;
  completedDate?: string | null;
  isBlocked: boolean;
  blockedReason?: string | null;
  tags?: string | null;
  checklists?: WorkItemChecklistDto[] | null;
  histories?: WorkItemHistoryDto[] | null;
  subTasks?: WorkItemListDto[] | null;
  predecessors?: WorkItemDependencyDto[] | null;
  successors?: WorkItemDependencyDto[] | null;
}

export interface WorkItemQueryParams extends BaseQueryParameters {
  projectId?: number;
  teamId?: number;
  statusId?: number;
  statusCode?: string;
  itemTypeId?: number;
  priorityId?: number;
  assigneeUserId?: number;
  leadUserId?: number;
  testerUserId?: number;
}

export interface CreateWorkItemDto {
  projectId: number;
  parentWorkItemId?: number | null;
  itemTypeId: number;
  title: string;
  description?: string | null;
  acceptanceCriteria?: string | null;
  priorityId: number;
  severityId?: number | null;
  estimatedHours?: number | null;
  targetQuantity?: number | null;
  teamId?: number | null;
  leadUserId?: number | null;
  assigneeUserId?: number | null;
  testerUserId?: number | null;
  dueDate?: string | null;
  tags?: string | null;
}

export interface UpdateWorkItemDto {
  title?: string | null;
  description?: string | null;
  acceptanceCriteria?: string | null;
  priorityId?: number | null;
  severityId?: number | null;
  estimatedHours?: number | null;
  targetQuantity?: number | null;
  dueDate?: string | null;
  tags?: string | null;
}

export interface AssignLeadDto {
  leadUserId: number;
  comment?: string | null;
}

export interface AssignDeveloperDto {
  assigneeUserId: number;
  isLeadOwnTask: boolean;
  comment?: string | null;
}

export interface CreateChecklistDto {
  title: string;
  displayOrder: number;
}

export interface UpdateChecklistTitleDto {
  title: string;
}

export interface CreateWorkItemDependencyDto {
  successorItemId: number;
  dependencyTypeId: number;
  notes?: string | null;
}

export interface AddWorkItemCommentRequest {
  body: string;
}
