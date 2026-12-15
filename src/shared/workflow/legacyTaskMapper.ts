import { TaskItem, TaskStatus } from '@/contracts/models';
import {
  OperationalLifecycleStatus,
  TaskWorkflowSnapshot,
  WorkflowStageCode,
  WorkflowTemplateCode,
} from './workflow.types';
import { LATEST_TEMPLATE_VERSION } from './workflowTemplates';

export interface LegacyTaskMappingResult {
  snapshot: TaskWorkflowSnapshot;
  unresolvedNotes: string[];
}

const LEGACY_STATUS_MAP: Record<
  TaskStatus,
  {
    template: WorkflowTemplateCode;
    stage: WorkflowStageCode | null;
    lifecycle: OperationalLifecycleStatus;
    isStageUnresolved: boolean;
    note?: string;
  }
> = {
  Assigned: {
    template: 'general',
    stage: 'assigned',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  Cancelled: {
    template: 'general',
    stage: 'cancelled',
    lifecycle: 'Cancelled',
    isStageUnresolved: false,
  },
  InProgress: {
    template: 'general',
    stage: 'working',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  Hold: {
    template: 'general',
    stage: null,
    lifecycle: 'OnHold',
    isStageUnresolved: true,
    note: 'Legacy Hold status does not record prior active workflow stage; stage remains unresolved until resumed or server-reconciled.',
  },
  InReview: {
    template: 'it',
    stage: 'review',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  QA: {
    template: 'it',
    stage: 'qa',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  QAPassed: {
    template: 'it',
    stage: 'approval',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  Closed: {
    template: 'general',
    stage: 'closed',
    lifecycle: 'Closed',
    isStageUnresolved: false,
  },
  Reopened: {
    template: 'general',
    stage: 'working',
    lifecycle: 'Active',
    isStageUnresolved: false,
  },
  Unknown: {
    template: 'general',
    stage: null,
    lifecycle: 'Active',
    isStageUnresolved: true,
  },
};

/**
 * Non-destructive mapper from legacy TaskItem status to canonical TaskWorkflowSnapshot.
 * Never infers a lost stage for Hold tasks and preserves execution progress independently of closure.
 */
export function mapLegacyTaskToWorkflowSnapshot(
  task: TaskItem,
  options?: { assignmentBatchId?: string | null }
): LegacyTaskMappingResult {
  const mapping = LEGACY_STATUS_MAP[task.status];
  const unresolvedNotes: string[] = [];

  if (!mapping) {
    unresolvedNotes.push(`Unrecognized legacy status '${String(task.status)}' preserved without inference.`);
    return {
      snapshot: {
        taskId: task.id,
        organisationId: task.organisationId,
        assignmentBatchId: options?.assignmentBatchId ?? task.assignmentBatchId ?? null,
        workflowTemplateCode: 'general',
        workflowVersion: LATEST_TEMPLATE_VERSION.general,
        currentStageCode: null,
        priorStageCode: null,
        lifecycleStatus: 'Active',
        executionProgress: task.progressPercentage ?? 0,
        pendingRequests: {},
        allowedActions: [],
        checklistIncompleteCount: 0,
        openDependenciesCount: 0,
        rowVersion: task.rowVersion,
        legacySourceStatus: task.status,
        isStageUnresolved: true,
        isProvisionalLegacySnapshot: true,
      },
      unresolvedNotes,
    };
  }

  if (mapping.note) {
    unresolvedNotes.push(mapping.note);
  }
  unresolvedNotes.push(
    `Provisional legacy mapping from status '${task.status}' pending verified server workflowTemplateCode.`
  );

  return {
    snapshot: {
      taskId: task.id,
      organisationId: task.organisationId,
      assignmentBatchId: options?.assignmentBatchId ?? task.assignmentBatchId ?? null,
      workflowTemplateCode: mapping.template,
      workflowVersion: LATEST_TEMPLATE_VERSION[mapping.template],
      currentStageCode: mapping.stage,
      priorStageCode: null,
      lifecycleStatus: mapping.lifecycle,
      executionProgress: task.progressPercentage ?? 0,
      pendingRequests: {},
      allowedActions: [],
      checklistIncompleteCount: 0,
      openDependenciesCount: 0,
      rowVersion: task.rowVersion,
      legacySourceStatus: task.status,
      isStageUnresolved: mapping.isStageUnresolved,
      isProvisionalLegacySnapshot: true,
    },
    unresolvedNotes,
  };
}

/**
 * Returns the authoritative workflowSnapshot when present on TaskItem,
 * falling back to provisional legacy mapping only when absent.
 */
export function resolveTaskWorkflowSnapshot(task: TaskItem): TaskWorkflowSnapshot {
  if (task.workflowSnapshot) {
    return task.workflowSnapshot;
  }
  return mapLegacyTaskToWorkflowSnapshot(task).snapshot;
}
