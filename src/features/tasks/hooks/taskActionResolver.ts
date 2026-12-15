import type { EffectiveTaskPermissionsDto } from '@/contracts/teamRbac';
import type { TaskStatus } from '@/contracts/models';
import type { IconName } from '@/design-system/primitives/AppIcon';
import type { TranslationKey } from '@/i18n';
import {
  resolveTaskActionCapabilities,
  type TaskActionCapabilities,
} from './useTaskRbacGuard';

export type QuickTaskActionId =
  | 'open'
  | 'assignLead'
  | 'assignAndStart'
  | 'startWork'
  | 'reassign'
  | 'updateProgress'
  | 'sendToLead'
  | 'review'
  | 'sendToQa'
  | 'verify'
  | 'approve'
  | 'returnForCorrection'
  | 'reopen'
  | 'hold'
  | 'resume'
  | 'close';

export interface ResolvedTaskAction {
  id: QuickTaskActionId;
  labelKey: TranslationKey;
  icon: IconName;
  variant: 'primary' | 'secondary' | 'ghost';
  requiresSheet?: boolean;
}

export interface ResolvedTaskActions {
  canOpen: boolean;
  primaryAction: ResolvedTaskAction | null;
  overflowActions: ResolvedTaskAction[];
  allActions: ResolvedTaskAction[];
  backlogCaps: TaskActionCapabilities;
  boardCaps: TaskActionCapabilities;
  qaCaps: TaskActionCapabilities;
}

export interface TaskActionTarget {
  id: string | number;
  status?: TaskStatus;
  statusCode?: string | null;
  statusName?: string | null;
  teamId?: string | number | null;
  projectId?: string | number | null;
  assigneeUserId?: string | number | null;
  assignedToId?: string | number | null;
  leadUserId?: string | number | null;
  testerUserId?: string | number | null;
  reporterUserId?: string | number | null;
  isLeadOwnTask?: boolean;
  isBlocked?: boolean;
  hasIncompleteChecklist?: boolean;
  hasIncompleteDependencies?: boolean;
  actualHours?: number | null;
  completedQuantity?: number | null;
  estimatedHours?: number | null;
  targetQuantity?: number | null;
}

export interface ResolveTaskQuickActionsParams {
  task: TaskActionTarget;
  isAuthenticated: boolean;
  sessionSource: 'real' | null;
  currentUserId?: string | number | null;
  isMasterAdmin: boolean;
  hasSystemScreenView: boolean;
  effective?: EffectiveTaskPermissionsDto | null;
}

/**
 * Only actions backed by verified backend endpoints are enabled here.
 * Hold, Resume, Cancel, and status-preserving Reassign remain blocked
 * (no backend endpoints in Swagger).
 */
const SUPPORTED_BACKEND_ACTIONS: ReadonlySet<QuickTaskActionId> = new Set([
  'open',
  'assignLead',
  'assignAndStart',
  'startWork',
  'updateProgress',
  'sendToLead',
  'sendToQa',
  'returnForCorrection',
  'verify',
  'reopen',
  'close',
]);

const ACTION_DEFINITIONS: Record<QuickTaskActionId, ResolvedTaskAction> = {
  open: { id: 'open', labelKey: 'tasks.quickActions.open', icon: 'ExternalLink', variant: 'ghost' },
  assignLead: {
    id: 'assignLead',
    labelKey: 'tasks.assignLead',
    icon: 'UserCheck',
    variant: 'secondary',
    requiresSheet: true,
  },
  assignAndStart: {
    id: 'assignAndStart',
    labelKey: 'tasks.startAndAssign',
    icon: 'Play',
    variant: 'primary',
    requiresSheet: true,
  },
  startWork: {
    id: 'startWork',
    labelKey: 'tasks.actions.start',
    icon: 'Play',
    variant: 'primary',
  },
  reassign: { id: 'reassign', labelKey: 'tasks.actions.reassign', icon: 'UserPlus', variant: 'secondary', requiresSheet: true },
  updateProgress: { id: 'updateProgress', labelKey: 'tasks.actions.progress', icon: 'TrendingUp', variant: 'secondary', requiresSheet: true },
  sendToLead: { id: 'sendToLead', labelKey: 'tasks.actions.submit', icon: 'Send', variant: 'primary', requiresSheet: true },
  review: { id: 'review', labelKey: 'tasks.quickActions.review', icon: 'Eye', variant: 'primary', requiresSheet: true },
  sendToQa: { id: 'sendToQa', labelKey: 'tasks.quickActions.sendToQa', icon: 'ShieldCheck', variant: 'primary', requiresSheet: true },
  verify: { id: 'verify', labelKey: 'tasks.quickActions.complete', icon: 'CheckCircle2', variant: 'primary', requiresSheet: true },
  approve: { id: 'approve', labelKey: 'tasks.actions.approveReview', icon: 'Check', variant: 'primary' },
  returnForCorrection: { id: 'returnForCorrection', labelKey: 'tasks.actions.requestChanges', icon: 'RotateCcw', variant: 'secondary', requiresSheet: true },
  reopen: { id: 'reopen', labelKey: 'tasks.actions.reopen', icon: 'RefreshCw', variant: 'secondary', requiresSheet: true },
  hold: { id: 'hold', labelKey: 'tasks.actions.hold', icon: 'Pause', variant: 'secondary', requiresSheet: true },
  resume: { id: 'resume', labelKey: 'tasks.actions.resume', icon: 'Play', variant: 'primary' },
  close: { id: 'close', labelKey: 'tasks.actions.close', icon: 'CheckSquare', variant: 'primary', requiresSheet: true },
};

function parsePositiveInt(val?: string | number | null): number | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

const ASSIGN_LEAD_SOURCE_STATUSES = new Set([
  'OPEN', 'TODO', 'BACKLOG', 'NEW', 'CREATED', 'ASSIGNED',
]);
const ASSIGN_AND_START_SOURCE_STATUSES = new Set([
  'OPEN', 'TODO', 'BACKLOG', 'NEW', 'CREATED', 'ASSIGNED', 'ASSIGNED_TO_LEAD', 'HOLD', 'ON_HOLD', 'REOPENED',
]);
const SELF_START_SOURCE_STATUSES = new Set([
  'OPEN', 'TODO', 'BACKLOG', 'NEW', 'CREATED', 'ASSIGNED', 'ASSIGNED_TO_LEAD', 'REOPENED',
]);
const IN_PROGRESS_SOURCE_STATUSES = new Set(['IN_PROGRESS', 'REOPENED']);
const LEAD_REVIEW_SOURCE_STATUSES = new Set(['IN_REVIEW', 'SUBMITTED_TO_LEAD', 'WITH_LEAD', 'LEAD_REVIEW']);
const QA_SOURCE_STATUSES = new Set(['QA', 'IN_QA', 'TESTING', 'UNDER_TEST']);
const COMPLETED_SOURCE_STATUSES = new Set(['COMPLETED', 'QA_PASSED']);
const CLOSED_SOURCE_STATUSES = new Set(['CLOSED']);

function normalizeVerifiedStatusCode(task: TaskActionTarget): string {
  const raw = (task.statusCode || task.statusName || '').trim();
  if (raw) {
    return raw.toUpperCase().replace(/[\s-]+/g, '_');
  }
  if (task.status && task.status !== 'Unknown') {
    if (task.status === 'Assigned') return 'ASSIGNED';
    if (task.status === 'InProgress') return 'IN_PROGRESS';
    if (task.status === 'InReview') return 'IN_REVIEW';
    if (task.status === 'QA') return 'QA';
    if (task.status === 'QAPassed') return 'QA_PASSED';
    if (task.status === 'Closed') return 'CLOSED';
    if (task.status === 'Hold') return 'HOLD';
    if (task.status === 'Reopened') return 'REOPENED';
  }
  return '';
}

export function resolveTaskQuickActions(params: ResolveTaskQuickActionsParams): ResolvedTaskActions {
  const taskTeamId = parsePositiveInt(params.task.teamId);
  const currentId = parsePositiveInt(params.currentUserId);
  const assigneeId = parsePositiveInt(params.task.assigneeUserId ?? params.task.assignedToId);

  // Never apply effective permissions from an unrelated team
  const scopedEffective =
    params.effective &&
      taskTeamId !== undefined &&
      params.effective.teamId === taskTeamId
      ? params.effective
      : null;

  const baseParams = {
    isAuthenticated: params.isAuthenticated,
    sessionSource: params.sessionSource,
    isMasterAdmin: params.isMasterAdmin,
    hasSystemScreenView: params.hasSystemScreenView,
    teamId: taskTeamId,
    effective: scopedEffective,
  };

  const backlogCaps = resolveTaskActionCapabilities({ ...baseParams, subScreenCode: 'BACKLOG' });
  const boardCaps = resolveTaskActionCapabilities({ ...baseParams, subScreenCode: 'BOARD' });
  const qaCaps = resolveTaskActionCapabilities({ ...baseParams, subScreenCode: 'QA_GATE' });
  const projectCaps = resolveTaskActionCapabilities({ ...baseParams, subScreenCode: 'PROJECTS' });

  const canOpen = backlogCaps.canView || boardCaps.canView || qaCaps.canView || projectCaps.canView;
  if (!canOpen) {
    return {
      canOpen: false,
      primaryAction: null,
      overflowActions: [],
      allActions: [],
      backlogCaps,
      boardCaps,
      qaCaps,
    };
  }

  const normalizedStatus = normalizeVerifiedStatusCode(params.task);
  const isBlocked = Boolean(params.task.isBlocked || params.task.hasIncompleteDependencies);

  const isAssignee = currentId !== undefined && currentId === assigneeId;
  const isLead = currentId !== undefined && currentId === parsePositiveInt(params.task.leadUserId);
  const isGlobalManager = Boolean(
    params.isMasterAdmin || scopedEffective?.isGlobalAdminOrManager
  );
  const hasScopedAuth = Boolean(params.isMasterAdmin || scopedEffective !== null);
  const canHandOffReview =
    (isLead && hasScopedAuth && boardCaps.canView) ||
    boardCaps.canAssign;
  const workflowCandidates: QuickTaskActionId[] = [];
  const pushIfSupported = (id: QuickTaskActionId) => {
    if (SUPPORTED_BACKEND_ACTIONS.has(id) && !workflowCandidates.includes(id)) {
      workflowCandidates.push(id);
    }
  };

  if (ASSIGN_AND_START_SOURCE_STATUSES.has(normalizedStatus) && !isBlocked && boardCaps.canAssign) {
    pushIfSupported('assignAndStart');
  } else if (
    SELF_START_SOURCE_STATUSES.has(normalizedStatus) &&
    !isBlocked &&
    !boardCaps.canAssign &&
    isAssignee &&
    boardCaps.canEdit
  ) {
    pushIfSupported('startWork');
  }

  if (ASSIGN_LEAD_SOURCE_STATUSES.has(normalizedStatus) && (backlogCaps.canAssign || boardCaps.canAssign)) {
    pushIfSupported('assignLead');
  }

  if (IN_PROGRESS_SOURCE_STATUSES.has(normalizedStatus)) {
    const canActOnExecution = (isAssignee && boardCaps.canEdit) || isGlobalManager;
    const hasLoggedProgress =
      (params.task.actualHours ?? 0) > 0 || (params.task.completedQuantity ?? 0) > 0;
    const prioritizeProgress =
      normalizedStatus === 'REOPENED' ||
      Boolean(params.task.hasIncompleteChecklist) ||
      !hasLoggedProgress;

    if (canActOnExecution) {
      if (prioritizeProgress) {
        pushIfSupported('updateProgress');
        if (!isBlocked) pushIfSupported('sendToLead');
      } else {
        if (!isBlocked) pushIfSupported('sendToLead');
        pushIfSupported('updateProgress');
      }
    }
  }

  // From here each condition is exactly what the server checks, so no button can be refused.
  if (LEAD_REVIEW_SOURCE_STATUSES.has(normalizedStatus)) {
    if (canHandOffReview) {
      pushIfSupported('sendToQa');
      pushIfSupported('returnForCorrection');
    }
  }

  if (QA_SOURCE_STATUSES.has(normalizedStatus) && qaCaps.canVerify) {
    pushIfSupported('verify');
    pushIfSupported('reopen');
  }

  if (COMPLETED_SOURCE_STATUSES.has(normalizedStatus)) {
    if (projectCaps.canClose) pushIfSupported('close');
    if (qaCaps.canVerify) pushIfSupported('reopen');
  }

  if (CLOSED_SOURCE_STATUSES.has(normalizedStatus) && qaCaps.canVerify) {
    pushIfSupported('reopen');
  }

  const resolvedWorkflow = workflowCandidates.map((id) => ACTION_DEFINITIONS[id]);
  const primaryAction = resolvedWorkflow[0] ?? null;
  const overflowActions = resolvedWorkflow.slice(1);
  const allActions = [ACTION_DEFINITIONS.open, ...resolvedWorkflow];

  return {
    canOpen,
    primaryAction,
    overflowActions,
    allActions,
    backlogCaps,
    boardCaps,
    qaCaps,
  };
}
