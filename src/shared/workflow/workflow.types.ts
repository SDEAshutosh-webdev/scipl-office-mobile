export type WorkflowTemplateCode =
  | 'general'
  | 'office'
  | 'it'
  | 'qa'
  | 'survey'
  | 'support';

export type WorkflowStageCode =
  | 'assigned'
  | 'accepted'
  | 'working'
  | 'review'
  | 'qa'
  | 'qc'
  | 'approval'
  | 'verification'
  | 'closed'
  | 'cancelled';

export type OperationalLifecycleStatus =
  | 'Active'
  | 'OnHold'
  | 'Blocked'
  | 'Closed'
  | 'Cancelled';

export type CanonicalActionCode =
  | 'accept'
  | 'start'
  | 'progress'
  | 'submit'
  | 'pass'
  | 'reject'
  | 'comment'
  | 'attach'
  | 'check'
  | 'requestHold'
  | 'approveHold'
  | 'denyHold'
  | 'hold'
  | 'resume'
  | 'block'
  | 'unblock'
  | 'requestExtension'
  | 'approveExtension'
  | 'denyExtension'
  | 'extend'
  | 'reassign'
  | 'cancel'
  | 'remind'
  | 'stopRepeat'
  | 'reopen';

export interface HoldRequestMetadata {
  requestId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedBy: string;
  requestedAtUtc: string;
  resolvedBy?: string;
  resolvedAtUtc?: string;
  reason: string;
}

export interface ExtensionRequestMetadata {
  requestId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedBy: string;
  requestedAtUtc: string;
  requestedDueAtUtc: string;
  resolvedBy?: string;
  resolvedAtUtc?: string;
  reason: string;
}

export interface WorkflowChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  updatedAtUtc?: string;
  updatedBy?: string;
}

export interface WorkflowPendingRequests {
  holdRequest?: HoldRequestMetadata | null;
  extensionRequest?: ExtensionRequestMetadata | null;
}

export interface WorkflowTemplateDefinition {
  code: WorkflowTemplateCode;
  version: number;
  label: string;
  stages: readonly WorkflowStageCode[];
  stageCapabilities: Partial<Record<WorkflowStageCode, readonly string[]>>;
}

export interface WorkflowPolicyBoundaries {
  /** PDR-02: Workflow template selection policy */
  workflowSelectionMode: 'manual' | 'division_default' | 'unresolved';
  /** PDR-03: Automatic priority escalation */
  autoPriorityEnabled: boolean;
  /** PDR-04: Separation of duties (assignee cannot approve own stage) */
  enforceSeparationOfDuties: boolean;
  /** PDR-05: Working-day vs calendar-day SLA calculation */
  workingDayCalendarMode: 'calendar_days' | 'working_days' | 'unresolved';
  /** PDR-07: Hold and extension authority */
  holdExtensionAuthority: 'manager_approval' | 'direct_allowed' | 'unresolved';
  /** PDR-08: Checklist and dependency gating on submit */
  checklistDependencyGateMode: 'hard_block' | 'warning_only' | 'unresolved';
  /** PDR-09: Multi-assignee execution semantics */
  multiAssigneeExecutionMode: 'independent_batch' | 'parent_subtasks' | 'shared_single' | 'unresolved';
}

export const DEFAULT_UNRESOLVED_POLICY_BOUNDARIES: WorkflowPolicyBoundaries = {
  workflowSelectionMode: 'unresolved',
  autoPriorityEnabled: false,
  enforceSeparationOfDuties: true,
  workingDayCalendarMode: 'unresolved',
  holdExtensionAuthority: 'unresolved',
  checklistDependencyGateMode: 'unresolved',
  multiAssigneeExecutionMode: 'unresolved',
};

/**
 * Explicit development/test policy fixture for exercising full V58 transitions
 * while PDR-01..09 remain pending Product Owner sign-off for production.
 */
export const DEV_SIMULATION_POLICY_BOUNDARIES: WorkflowPolicyBoundaries = {
  workflowSelectionMode: 'manual',
  autoPriorityEnabled: false,
  enforceSeparationOfDuties: true,
  workingDayCalendarMode: 'calendar_days',
  holdExtensionAuthority: 'manager_approval',
  checklistDependencyGateMode: 'hard_block',
  multiAssigneeExecutionMode: 'independent_batch',
};

export interface TaskWorkflowSnapshot {
  taskId: string;
  organisationId?: string;
  assignmentBatchId?: string | null;
  workflowTemplateCode: WorkflowTemplateCode;
  workflowVersion: number;
  /** Null when legacy Hold task stage cannot be safely inferred. */
  currentStageCode: WorkflowStageCode | null;
  priorStageCode?: WorkflowStageCode | null;
  lifecycleStatus: OperationalLifecycleStatus;
  /** Execution progress (0..100), strictly independent of stage closure/QA. */
  executionProgress: number;
  pendingRequests: WorkflowPendingRequests;
  allowedActions: CanonicalActionCode[];
  designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
  checklistItems?: WorkflowChecklistItem[];
  checklistIncompleteCount: number;
  openDependenciesCount: number;
  rowVersion: string;
  legacySourceStatus?: string;
  isStageUnresolved?: boolean;
  isProvisionalLegacySnapshot?: boolean;
  isCurrentlyReopened?: boolean;
  reopenedCount?: number;
  lastReopenedAtUtc?: string;
  lastReopenedBy?: string;
}
