import {
  CanonicalActionCode,
  DEFAULT_UNRESOLVED_POLICY_BOUNDARIES,
  TaskWorkflowSnapshot,
  WorkflowPolicyBoundaries,
  WorkflowStageCode,
} from './workflow.types';
import { getNextStageInTemplate, getWorkflowTemplate } from './workflowTemplates';

export interface CanonicalActionDefinition {
  code: CanonicalActionCode;
  label: string;
  category:
    | 'Lifecycle'
    | 'Progress'
    | 'StageAdvance'
    | 'StageGate'
    | 'Collaboration'
    | 'Request'
    | 'RequestDecision'
    | 'Schedule'
    | 'Ownership'
    | 'Terminal'
    | 'Notification'
    | 'Recurrence';
  requiresReason?: boolean;
  requiresIfMatch?: boolean;
  requiredCapabilities: readonly string[];
  allowAssigneeSelf?: boolean;
  allowAnyViewer?: boolean;
}

export const CANONICAL_ACTION_REGISTRY: Record<CanonicalActionCode, CanonicalActionDefinition> = {
  accept: {
    code: 'accept',
    label: 'Accept task',
    category: 'Lifecycle',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.read.self', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  start: {
    code: 'start',
    label: 'Start work',
    category: 'Lifecycle',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  progress: {
    code: 'progress',
    label: 'Update progress',
    category: 'Progress',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  submit: {
    code: 'submit',
    label: 'Submit work',
    category: 'StageAdvance',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  pass: {
    code: 'pass',
    label: 'Approve stage',
    category: 'StageGate',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify'],
  },
  reject: {
    code: 'reject',
    label: 'Request changes',
    category: 'StageGate',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify'],
  },
  comment: {
    code: 'comment',
    label: 'Comment',
    category: 'Collaboration',
    requiredCapabilities: ['tasks.comment', 'tasks.update', 'tasks.write', 'tasks.manage', 'tasks.assign'],
  },
  attach: {
    code: 'attach',
    label: 'Add evidence',
    category: 'Collaboration',
    requiredCapabilities: ['tasks.attach', 'tasks.update', 'tasks.write', 'tasks.progress', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  check: {
    code: 'check',
    label: 'Toggle checklist',
    category: 'Collaboration',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.assign'],
    allowAssigneeSelf: true,
  },
  requestHold: {
    code: 'requestHold',
    label: 'Request hold',
    category: 'Request',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.hold'],
    allowAssigneeSelf: true,
  },
  approveHold: {
    code: 'approveHold',
    label: 'Approve hold',
    category: 'RequestDecision',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.hold', 'tasks.approve'],
  },
  denyHold: {
    code: 'denyHold',
    label: 'Reject hold',
    category: 'RequestDecision',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.hold', 'tasks.approve'],
  },
  hold: {
    code: 'hold',
    label: 'Pause (direct)',
    category: 'Lifecycle',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.hold', 'tasks.approve'],
  },
  resume: {
    code: 'resume',
    label: 'Resume',
    category: 'Lifecycle',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.hold', 'tasks.progress', 'tasks.approve'],
    allowAssigneeSelf: true,
  },
  block: {
    code: 'block',
    label: 'Mark blocked',
    category: 'Lifecycle',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.hold'],
    allowAssigneeSelf: true,
  },
  unblock: {
    code: 'unblock',
    label: 'Unblock',
    category: 'Lifecycle',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.hold'],
    allowAssigneeSelf: true,
  },
  requestExtension: {
    code: 'requestExtension',
    label: 'Request extension',
    category: 'Request',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.progress', 'tasks.execute', 'tasks.extend'],
    allowAssigneeSelf: true,
  },
  approveExtension: {
    code: 'approveExtension',
    label: 'Approve extension',
    category: 'RequestDecision',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.extend', 'tasks.approve'],
  },
  denyExtension: {
    code: 'denyExtension',
    label: 'Reject extension',
    category: 'RequestDecision',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.extend', 'tasks.approve'],
  },
  extend: {
    code: 'extend',
    label: 'Extend deadline',
    category: 'Schedule',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.extend', 'tasks.approve'],
  },
  reassign: {
    code: 'reassign',
    label: 'Reassign',
    category: 'Ownership',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.reassign', 'tasks.assign'],
  },
  cancel: {
    code: 'cancel',
    label: 'Cancel task',
    category: 'Terminal',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.cancel', 'tasks.approve'],
  },
  remind: {
    code: 'remind',
    label: 'Remind',
    category: 'Notification',
    requiredCapabilities: ['tasks.remind', 'tasks.assign', 'tasks.approve'],
  },
  stopRepeat: {
    code: 'stopRepeat',
    label: 'Stop repeat',
    category: 'Recurrence',
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.schedule', 'tasks.assign'],
  },
  reopen: {
    code: 'reopen',
    label: 'Reopen',
    category: 'Lifecycle',
    requiresReason: true,
    requiresIfMatch: true,
    requiredCapabilities: ['tasks.reopen'],
  },
};

export interface WorkflowActorContext {
  actorEmployeeId: string;
  isAssignee: boolean;
  isAssigner: boolean;
  hasTaskScopeAccess: boolean;
  hasCapability: (capability: string) => boolean;
}

export interface WorkflowActionEvaluationInput {
  snapshot: TaskWorkflowSnapshot;
  actionCode: CanonicalActionCode;
  actor: WorkflowActorContext;
  payload?: {
    reason?: string;
    progress?: number;
    requestedDueAtUtc?: string;
    recipientId?: string;
  };
  ifMatch?: string;
  idempotencyKey?: string;
  policies?: WorkflowPolicyBoundaries;
}

export interface WorkflowActionEvaluationResult {
  allowed: boolean;
  statusCode: 200 | 400 | 403 | 409 | 428;
  reason?: string;
  nextStage?: WorkflowStageCode | null;
  nextLifecycle?: TaskWorkflowSnapshot['lifecycleStatus'];
}

const GATE_STAGES = new Set<WorkflowStageCode>(['review', 'qa', 'qc', 'approval', 'verification']);

/**
 * Single transition & authorisation boundary for all 25 canonical workflow actions.
 * Used identically by both action discovery and transition execution.
 */
export function evaluateWorkflowAction(
  input: WorkflowActionEvaluationInput
): WorkflowActionEvaluationResult {
  const { snapshot, actionCode, actor, payload, ifMatch } = input;
  const policies = input.policies ?? DEFAULT_UNRESOLVED_POLICY_BOUNDARIES;

  const def = CANONICAL_ACTION_REGISTRY[actionCode];
  if (!def) {
    return {
      allowed: false,
      statusCode: 400,
      reason: `Unsupported workflow action code '${String(actionCode)}'.`,
    };
  }

  if (!actor.hasTaskScopeAccess) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Task is outside your authorised scope.',
    };
  }

  const template = getWorkflowTemplate(snapshot.workflowTemplateCode, snapshot.workflowVersion);
  if (!template) {
    return {
      allowed: false,
      statusCode: 400,
      reason: `Unknown workflow template '${snapshot.workflowTemplateCode}@v${snapshot.workflowVersion}'.`,
    };
  }

  // Actor capability + relationship check
  const stageSpecificCaps =
    snapshot.currentStageCode && (actionCode === 'pass' || actionCode === 'reject')
      ? template.stageCapabilities[snapshot.currentStageCode] ?? def.requiredCapabilities
      : def.requiredCapabilities;

  const hasExplicitCap = stageSpecificCaps.some((cap) => actor.hasCapability(cap));
  const hasAssigneePrivilege = Boolean(def.allowAssigneeSelf && actor.isAssignee);

  if (!hasExplicitCap && !(hasAssigneePrivilege && stageSpecificCaps.some((c) => actor.hasCapability(c)))) {
    return {
      allowed: false,
      statusCode: 403,
      reason: `Missing required capability for action '${actionCode}'.`,
    };
  }

  if (
    policies.enforceSeparationOfDuties &&
    (actionCode === 'pass' || actionCode === 'reject') &&
    actor.isAssignee
  ) {
    return {
      allowed: false,
      statusCode: 403,
      reason: 'Separation of duties prohibits an assignee from approving or rejecting their own stage.',
    };
  }

  // Lifecycle & Stage precondition checks
  const stage = snapshot.currentStageCode;
  const life = snapshot.lifecycleStatus;

  if (actionCode === 'accept') {
    if (life !== 'Active' || stage !== 'assigned') {
      return { allowed: false, statusCode: 403, reason: `'accept' requires Active lifecycle at 'assigned' stage.` };
    }
  } else if (actionCode === 'start') {
    if (life !== 'Active' || (stage !== 'accepted' && stage !== 'assigned')) {
      return { allowed: false, statusCode: 403, reason: `'start' requires Active lifecycle at 'assigned' or 'accepted' stage.` };
    }
  } else if (actionCode === 'progress') {
    if (life !== 'Active' || stage !== 'working') {
      return { allowed: false, statusCode: 403, reason: `'progress' requires Active lifecycle at 'working' stage.` };
    }
    if (
      payload?.progress !== undefined &&
      (Number.isNaN(payload.progress) || payload.progress < 0 || payload.progress > 100)
    ) {
      return { allowed: false, statusCode: 400, reason: `Progress must be between 0 and 100.` };
    }
  } else if (actionCode === 'submit') {
    if (life !== 'Active' || stage !== 'working') {
      return { allowed: false, statusCode: 403, reason: `'submit' requires Active lifecycle at 'working' stage.` };
    }
    if (snapshot.pendingRequests.holdRequest) {
      return { allowed: false, statusCode: 409, reason: `Cannot submit while a hold request is pending.` };
    }
    if (
      policies.checklistDependencyGateMode === 'hard_block' &&
      (snapshot.checklistIncompleteCount > 0 || snapshot.openDependenciesCount > 0)
    ) {
      return {
        allowed: false,
        statusCode: 409,
        reason: `Checklist items or dependencies must be completed before submitting.`,
      };
    }
  } else if (actionCode === 'pass' || actionCode === 'reject') {
    if (life !== 'Active' || !stage || !GATE_STAGES.has(stage)) {
      return { allowed: false, statusCode: 403, reason: `'${actionCode}' is only valid at a review/QA/QC/approval/verification stage.` };
    }
  } else if (actionCode === 'hold' || actionCode === 'requestHold') {
    if (life !== 'Active' || !stage || stage === 'closed' || stage === 'cancelled') {
      return { allowed: false, statusCode: 403, reason: `'${actionCode}' requires an Active non-terminal stage.` };
    }
  } else if (actionCode === 'approveHold' || actionCode === 'denyHold') {
    if (!snapshot.pendingRequests.holdRequest) {
      return { allowed: false, statusCode: 409, reason: `No pending hold request to resolve.` };
    }
  } else if (actionCode === 'resume') {
    if (life !== 'OnHold') {
      return { allowed: false, statusCode: 403, reason: `'resume' is only valid when lifecycle is OnHold.` };
    }
  } else if (actionCode === 'block') {
    if (life !== 'Active' || stage !== 'working') {
      return { allowed: false, statusCode: 403, reason: `'block' requires Active lifecycle at 'working' stage.` };
    }
  } else if (actionCode === 'unblock') {
    if (life !== 'Blocked') {
      return { allowed: false, statusCode: 403, reason: `'unblock' is only valid when lifecycle is Blocked.` };
    }
  } else if (actionCode === 'approveExtension' || actionCode === 'denyExtension') {
    if (!snapshot.pendingRequests.extensionRequest) {
      return { allowed: false, statusCode: 409, reason: `No pending extension request to resolve.` };
    }
  } else if (actionCode === 'cancel') {
    if (life === 'Closed' || life === 'Cancelled') {
      return { allowed: false, statusCode: 403, reason: `Cannot cancel an already Closed or Cancelled task.` };
    }
  } else if (actionCode === 'reopen') {
    if (life !== 'Closed' && life !== 'Cancelled') {
      return { allowed: false, statusCode: 403, reason: `'reopen' is only valid for Closed or Cancelled tasks.` };
    }
  }

  // Required metadata checks (when payload is supplied during execution)
  if (payload !== undefined) {
    if (def.requiresReason && (!payload.reason || !payload.reason.trim())) {
      return { allowed: false, statusCode: 400, reason: `Action '${actionCode}' requires a reason.` };
    }
    if (actionCode === 'reassign' && (!payload.recipientId || !payload.recipientId.trim())) {
      return { allowed: false, statusCode: 400, reason: `'reassign' requires a valid recipientId.` };
    }
    if (
      (actionCode === 'requestExtension' || actionCode === 'extend') &&
      (!payload.requestedDueAtUtc || Number.isNaN(Date.parse(payload.requestedDueAtUtc)))
    ) {
      return { allowed: false, statusCode: 400, reason: `'${actionCode}' requires a valid requestedDueAtUtc.` };
    }
  }

  // Concurrency check (when executing)
  if (def.requiresIfMatch && payload !== undefined) {
    if (!ifMatch) {
      return { allowed: false, statusCode: 428, reason: `If-Match rowVersion is required for '${actionCode}'.` };
    }
    if (ifMatch !== snapshot.rowVersion) {
      return { allowed: false, statusCode: 409, reason: `Concurrency conflict: expected ${snapshot.rowVersion}, got ${ifMatch}.` };
    }
  }

  // Compute resulting stage & lifecycle
  let nextStage: WorkflowStageCode | null = stage;
  let nextLifecycle: TaskWorkflowSnapshot['lifecycleStatus'] = life;

  if (actionCode === 'accept') nextStage = 'accepted';
  else if (actionCode === 'start') nextStage = 'working';
  else if (actionCode === 'submit' || actionCode === 'pass') {
    nextStage = stage ? getNextStageInTemplate(template, stage) : null;
    if (nextStage === 'closed') nextLifecycle = 'Closed';
  } else if (actionCode === 'reject') {
    nextStage = 'working';
  } else if (actionCode === 'hold' || actionCode === 'approveHold') {
    nextLifecycle = 'OnHold';
  } else if (actionCode === 'resume') {
    nextLifecycle = 'Active';
    nextStage = snapshot.priorStageCode ?? stage ?? null;
  } else if (actionCode === 'block') {
    nextLifecycle = 'Blocked';
  } else if (actionCode === 'unblock') {
    nextLifecycle = 'Active';
    nextStage = snapshot.priorStageCode ?? 'working';
  } else if (actionCode === 'cancel') {
    nextLifecycle = 'Cancelled';
    nextStage = 'cancelled';
  } else if (actionCode === 'reopen') {
    nextLifecycle = 'Active';
    nextStage = 'working';
  }

  return {
    allowed: true,
    statusCode: 200,
    nextStage,
    nextLifecycle,
  };
}

/**
 * Discovers allowed canonical actions using the exact same policy boundary.
 */
export function discoverAllowedWorkflowActions(
  snapshot: TaskWorkflowSnapshot,
  actor: WorkflowActorContext,
  policies: WorkflowPolicyBoundaries = DEFAULT_UNRESOLVED_POLICY_BOUNDARIES
): CanonicalActionCode[] {
  const codes = Object.keys(CANONICAL_ACTION_REGISTRY) as CanonicalActionCode[];
  return codes.filter(
    (code) =>
      evaluateWorkflowAction({
        snapshot,
        actionCode: code,
        actor,
        policies,
      }).allowed
  );
}

/**
 * Development-only state transition helper for local mock fixtures.
 * Backend remains authoritative for production transitions and allowedActions.
 */
export function simulateDevWorkflowTransition(
  input: WorkflowActionEvaluationInput
): TaskWorkflowSnapshot {
  if (!__DEV__) {
    throw new Error('Development workflow state-machine simulation is disabled in release builds.');
  }
  const evaluation = evaluateWorkflowAction(input);
  if (!evaluation.allowed) {
    throw new Error(evaluation.reason || `Transition '${input.actionCode}' rejected (${evaluation.statusCode}).`);
  }

  const prev = input.snapshot;
  const next: TaskWorkflowSnapshot = {
    ...prev,
    currentStageCode: evaluation.nextStage ?? prev.currentStageCode,
    lifecycleStatus: evaluation.nextLifecycle ?? prev.lifecycleStatus,
    priorStageCode:
      input.actionCode === 'hold' || input.actionCode === 'approveHold' || input.actionCode === 'block'
        ? prev.currentStageCode
        : input.actionCode === 'resume' || input.actionCode === 'unblock'
          ? null
          : prev.priorStageCode,
    executionProgress:
      input.actionCode === 'progress' && input.payload?.progress !== undefined
        ? input.payload.progress
        : prev.executionProgress,
    rowVersion: `RV_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
  };

  if (input.actionCode === 'requestHold' && input.payload?.reason) {
    next.pendingRequests = {
      ...prev.pendingRequests,
      holdRequest: {
        requestedBy: input.actor.actorEmployeeId,
        requestedAtUtc: new Date().toISOString(),
        reason: input.payload.reason,
      },
    };
  } else if (input.actionCode === 'approveHold' || input.actionCode === 'denyHold') {
    next.pendingRequests = { ...prev.pendingRequests, holdRequest: null };
  } else if (
    input.actionCode === 'requestExtension' &&
    input.payload?.reason &&
    input.payload.requestedDueAtUtc
  ) {
    next.pendingRequests = {
      ...prev.pendingRequests,
      extensionRequest: {
        requestedBy: input.actor.actorEmployeeId,
        requestedAtUtc: new Date().toISOString(),
        requestedDueAtUtc: input.payload.requestedDueAtUtc,
        reason: input.payload.reason,
      },
    };
  } else if (input.actionCode === 'approveExtension' || input.actionCode === 'denyExtension') {
    next.pendingRequests = { ...prev.pendingRequests, extensionRequest: null };
  }

  next.allowedActions = discoverAllowedWorkflowActions(next, input.actor, input.policies);
  return next;
}
