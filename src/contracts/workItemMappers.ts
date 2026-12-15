import { z } from 'zod';
import type { TaskItem, TaskPriority, TaskStatus } from '@/contracts/models';
import type { WorkItemListDto } from './workItems';

export const createWorkItemSchema = z.object({
  projectId: z.number().int().positive(),
  parentWorkItemId: z.number().int().positive().nullable().optional(),
  itemTypeId: z.number().int().positive(),
  title: z.string().trim().min(1).max(300),
  description: z.string().trim().max(4000).nullable().optional(),
  acceptanceCriteria: z.string().trim().max(2000).nullable().optional(),
  priorityId: z.number().int().positive(),
  severityId: z.number().int().positive().nullable().optional(),
  estimatedHours: z.number().nonnegative().nullable().optional(),
  targetQuantity: z.number().nonnegative().nullable().optional(),
  teamId: z.number().int().positive().nullable().optional(),
  leadUserId: z.number().int().positive().nullable().optional(),
  assigneeUserId: z.number().int().positive().nullable().optional(),
  testerUserId: z.number().int().positive().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  tags: z.string().trim().max(300).nullable().optional(),
});

function mapStatusToTaskStatus(statusCode?: string | null, statusName?: string | null): TaskStatus {
  const code = (statusCode || statusName || '').trim().toUpperCase();
  if (code.includes('CLOSED')) return 'Closed';
  if (code.includes('CANCEL')) return 'Cancelled';
  if (code.includes('QAPASSED') || code.includes('QA_PASSED') || code.includes('COMPLETE')) return 'QAPassed';
  if (code.includes('HOLD')) return 'Hold';
  if (code.includes('REOPEN')) return 'Reopened';
  if (code.includes('QA') || code.includes('TEST')) return 'QA';
  if (code.includes('REVIEW')) return 'InReview';
  if (code.includes('PROGRESS') || code.includes('STARTED')) return 'InProgress';
  if (code.includes('ASSIGN') || code.includes('OPEN') || code.includes('TODO') || code.includes('BACKLOG')) {
    return 'Assigned';
  }
  return 'Unknown';
}

function mapPriorityToTaskPriority(priorityCode?: string | null, priorityName?: string | null): TaskPriority {
  const p = (priorityCode || priorityName || '').trim().toUpperCase();
  if (p.includes('CRITICAL') || p.includes('URGENT')) return 'Urgent';
  if (p.includes('HIGH')) return 'High';
  if (p.includes('LOW')) return 'Low';
  return 'Normal';
}

export function mapWorkItemListToTaskItem(dto: WorkItemListDto): TaskItem {
  const status = mapStatusToTaskStatus(dto.statusCode, dto.statusName);
  return {
    id: String(dto.id),
    itemKey: dto.itemKey ?? undefined,
    title: dto.title?.trim() || dto.itemKey || `#${dto.id}`,
    description: '',
    status,
    statusCode: dto.statusCode ?? undefined,
    statusLabel: dto.statusName?.trim() || dto.statusCode?.trim() || '—',
    priority: mapPriorityToTaskPriority(dto.priorityCode, dto.priorityName),
    priorityLabel: dto.priorityName?.trim() || dto.priorityCode?.trim() || '—',
    progressPercentage: undefined,
    divisionId: '',
    teamId: dto.teamId ? String(dto.teamId) : undefined,
    teamName: dto.teamName ?? undefined,
    projectId: String(dto.projectId),
    projectName: dto.projectKey ?? undefined,
    assignedTo: {
      id: dto.assigneeUserId ? String(dto.assigneeUserId) : '',
      name: dto.assigneeName?.trim() || '—',
    },
    assignedBy: {
      id: '',
      name: '—',
    },
    leadUserId: dto.leadUserId ?? null,
    leadName: dto.leadName ?? null,
    testerUserId: dto.testerUserId ?? null,
    testerName: dto.testerName ?? null,
    isBlocked: dto.isBlocked,
    dueAtUtc: dto.dueDate || '',
    assignedAtUtc: '',
    allowedActions: [],
    reopenedCount: dto.reopenCount,
    commentsCount: undefined,
    attachmentsCount: undefined,
    rowVersion: '',
  };
}

/** Real WorkStatuses.StatusCode values for the app's simplified status names. */
const STATUS_FILTER_CODES: Partial<Record<TaskStatus, string>> = {
  Assigned: 'ASSIGNED_TO_LEAD',
  InProgress: 'IN_PROGRESS',
  InReview: 'LEAD_REVIEW',
  QA: 'UNDER_TEST',
  QAPassed: 'COMPLETED',
  Closed: 'CLOSED',
  Hold: 'ON_HOLD',
  Reopened: 'REOPENED',
  Cancelled: 'CANCELLED',
};

/** 'open' and 'all' have no single status code, so they return undefined (no filter). */
export function toStatusCodeFilter(status?: TaskStatus | 'open' | 'all'): string | undefined {
  return status && status !== 'open' && status !== 'all' ? STATUS_FILTER_CODES[status] : undefined;
}
