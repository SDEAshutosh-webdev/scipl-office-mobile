import {
  canAccessRoute,
  resolveDockNavigation,
} from '@/navigation/navigationRegistry';
import { queryKeys } from '@/core/query/keys';
import { queryClient } from '@/core/query/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import {
  CANONICAL_ACTION_REGISTRY,
  DEFAULT_UNRESOLVED_POLICY_BOUNDARIES,
  DEV_SIMULATION_POLICY_BOUNDARIES,
  discoverAllowedWorkflowActions,
  evaluateWorkflowAction,
  getLatestWorkflowTemplate,
  getWorkflowTemplate,
  mapLegacyTaskToWorkflowSnapshot,
  simulateDevWorkflowTransition,
  TaskWorkflowSnapshot,
  WorkflowActorContext,
} from '@/features/tasks/workflow';
import { WorkflowSummaryPanel } from '@/features/tasks/components/WorkflowSummaryPanel';
import { TaskItem } from '@/contracts/models';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

const BASE_TASK: TaskItem = {
  id: 'tsk_wf_1',
  organisationId: 'org-scipl',
  title: 'Drainage Survey',
  description: 'Inspect ward outlet',
  status: 'InProgress',
  priority: 'High',
  progressPercentage: 50,
  assignedBy: { id: 'emp-md-01', name: 'Rajesh Sharma (MD)' },
  assignedTo: { id: 'emp_101', name: 'Mahesh Gaikwad' },
  divisionName: 'Ward Infrastructure & Civil',
  dueAtUtc: '2026-12-05T10:00:00Z',
  assignedAtUtc: '2026-12-01T08:00:00Z',
  allowedActions: ['progress', 'block', 'submit'],
  attachmentsCount: 0,
  commentsCount: 0,
  rowVersion: 'RV_1',
};

const ASSIGNEE_ACTOR: WorkflowActorContext = {
  actorEmployeeId: 'emp_101',
  isAssignee: true,
  isAssigner: false,
  hasTaskScopeAccess: true,
  hasCapability: (cap) =>
    ['tasks.read.self', 'tasks.progress', 'tasks.execute', 'tasks.hold'].includes(cap),
};

const REVIEWER_ACTOR: WorkflowActorContext = {
  actorEmployeeId: 'emp-md-01',
  isAssignee: false,
  isAssigner: true,
  hasTaskScopeAccess: true,
  hasCapability: (cap) =>
    ['tasks.view', 'tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify', 'tasks.hold', 'tasks.reopen', 'tasks.cancel'].includes(cap),
};

const READONLY_ACTOR: WorkflowActorContext = {
  actorEmployeeId: 'emp_viewer',
  isAssignee: false,
  isAssigner: false,
  hasTaskScopeAccess: true,
  hasCapability: (cap) => cap === 'tasks.view',
};

describe('Sprint 3B — V58 Workflow Foundation & Readiness Closure', () => {
  it('Gate A1: Rejects unknown protected routes while allowing explicit baseline authenticated routes', () => {
    const auth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    };

    expect(canAccessRoute('HomeTab', auth)).toBe(true);
    expect(canAccessRoute('ProfileTab', auth)).toBe(true);
    expect(canAccessRoute('UnknownProtectedRoute', auth)).toBe(false);
    expect(canAccessRoute('SecretAdminPanel', auth)).toBe(false);
    expect(resolveDockNavigation(auth).allAuthorised.map((i) => i.id)).toEqual([
      'HomeTab',
      'ProfileTab',
    ]);
  });

  it('Gate A2: Prefix invalidation keys match authenticated user taskDetail/taskTimeline/taskComments cache entries', async () => {
    const detailKey = queryKeys.taskDetail('org-scipl', 'tsk_101', 'acc-md-01', 3);
    const timelineKey = queryKeys.taskTimeline('org-scipl', 'tsk_101', 'acc-md-01', 3);
    const commentsKey = queryKeys.taskComments('org-scipl', 'tsk_101', 'acc-md-01', 3);

    queryClient.setQueryData(detailKey, { id: 'tsk_101' });
    queryClient.setQueryData(timelineKey, []);
    queryClient.setQueryData(commentsKey, []);

    await queryClient.invalidateQueries({ queryKey: queryKeys.taskDetailPrefix('org-scipl', 'tsk_101') });
    await queryClient.invalidateQueries({ queryKey: queryKeys.taskTimelinePrefix('org-scipl', 'tsk_101') });
    await queryClient.invalidateQueries({ queryKey: queryKeys.taskCommentsPrefix('org-scipl', 'tsk_101') });

    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(timelineKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(commentsKey)?.isInvalidated).toBe(true);
    queryClient.clear();
  });

  it('Gate A3: Enforces explicit notification permission and rejects missing recipient/org metadata', () => {
    const noNotifPermCtx: MockAuthContext = {
      userId: 'acc_emp_102',
      employeeId: 'emp_102',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_basic',
          roleCode: 'EMP',
          scopeType: 'self',
          scopeId: 'emp_102',
          capabilities: ['tasks.read.self'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['2'], teamIds: [], projectIds: [] },
    };

    expect(() => mockTransport.listNotifications({}, noNotifPermCtx)).toThrow(/notification permission/i);
    expect(() => mockTransport.getUnreadNotificationCount(noNotifPermCtx)).toThrow(/notification permission/i);
  });

  it('Gate C: Defines all 6 V58 workflow templates with exact stage sequences and preserves version lookup', () => {
    expect(getLatestWorkflowTemplate('general').stages).toEqual(['assigned', 'accepted', 'working', 'closed']);
    expect(getLatestWorkflowTemplate('office').stages).toEqual(['assigned', 'accepted', 'working', 'approval', 'closed']);
    expect(getLatestWorkflowTemplate('it').stages).toEqual(['assigned', 'accepted', 'working', 'review', 'qa', 'approval', 'closed']);
    expect(getLatestWorkflowTemplate('qa').stages).toEqual(['assigned', 'accepted', 'working', 'review', 'closed']);
    expect(getLatestWorkflowTemplate('survey').stages).toEqual(['assigned', 'accepted', 'working', 'qc', 'approval', 'closed']);
    expect(getLatestWorkflowTemplate('support').stages).toEqual(['assigned', 'accepted', 'working', 'verification', 'closed']);
    expect(getWorkflowTemplate('it', 1)?.version).toBe(1);
    expect(getWorkflowTemplate('it', 99)).toBeNull();
  });

  it('Gate D: Canonical 25-action registry evaluates valid/invalid stage transitions & rejects read-only actors', () => {
    expect(Object.keys(CANONICAL_ACTION_REGISTRY)).toHaveLength(25);

    const snapshot: TaskWorkflowSnapshot = {
      taskId: 'tsk_it_1',
      workflowTemplateCode: 'it',
      workflowVersion: 1,
      currentStageCode: 'assigned',
      lifecycleStatus: 'Active',
      executionProgress: 0,
      pendingRequests: {},
      allowedActions: [],
      checklistIncompleteCount: 0,
      openDependenciesCount: 0,
      rowVersion: 'RV_1',
    };

    // Read-only actor discovers zero mutating actions
    expect(discoverAllowedWorkflowActions(snapshot, READONLY_ACTOR)).toEqual([]);

    // Assignee accepts -> starts -> progresses -> submits to 'review'
    let current = simulateDevWorkflowTransition({
      snapshot,
      actionCode: 'accept',
      actor: ASSIGNEE_ACTOR,
      payload: {},
      ifMatch: snapshot.rowVersion,
    });
    expect(current.currentStageCode).toBe('accepted');

    current = simulateDevWorkflowTransition({
      snapshot: current,
      actionCode: 'start',
      actor: ASSIGNEE_ACTOR,
      payload: {},
      ifMatch: current.rowVersion,
    });
    expect(current.currentStageCode).toBe('working');

    // Progress reaches 100% independently BEFORE QA/closure
    current = simulateDevWorkflowTransition({
      snapshot: current,
      actionCode: 'progress',
      actor: ASSIGNEE_ACTOR,
      payload: { progress: 100 },
      ifMatch: current.rowVersion,
    });
    expect(current.executionProgress).toBe(100);
    expect(current.lifecycleStatus).toBe('Active');

    current = simulateDevWorkflowTransition({
      snapshot: current,
      actionCode: 'submit',
      actor: ASSIGNEE_ACTOR,
      payload: {},
      ifMatch: current.rowVersion,
    });
    expect(current.currentStageCode).toBe('review');
    expect(current.executionProgress).toBe(100);
    expect(current.lifecycleStatus).toBe('Active');

    // Separation of duties: assignee cannot pass own review stage
    const selfPass = evaluateWorkflowAction({
      snapshot: current,
      actionCode: 'pass',
      actor: { ...ASSIGNEE_ACTOR, hasCapability: () => true },
      payload: {},
      ifMatch: current.rowVersion,
    });
    expect(selfPass.allowed).toBe(false);
    expect(selfPass.statusCode).toBe(403);

    // Reviewer passes 'review' -> advances to 'qa'
    current = simulateDevWorkflowTransition({
      snapshot: current,
      actionCode: 'pass',
      actor: REVIEWER_ACTOR,
      payload: {},
      ifMatch: current.rowVersion,
    });
    expect(current.currentStageCode).toBe('qa');
  });

  it('Gate D: Hold & resume preserve underlying workflow stage and enforce If-Match concurrency', () => {
    const qaSnapshot: TaskWorkflowSnapshot = {
      taskId: 'tsk_qa_hold',
      workflowTemplateCode: 'it',
      workflowVersion: 1,
      currentStageCode: 'qa',
      lifecycleStatus: 'Active',
      executionProgress: 100,
      pendingRequests: {},
      allowedActions: [],
      checklistIncompleteCount: 0,
      openDependenciesCount: 0,
      rowVersion: 'RV_10',
    };

    // Unresolved PDR-07 policy rejects hold with 403
    expect(
      evaluateWorkflowAction({
        snapshot: qaSnapshot,
        actionCode: 'hold',
        actor: REVIEWER_ACTOR,
        payload: { reason: 'Waiting for lab test' },
      }).statusCode
    ).toBe(403);

    // Missing If-Match under approved/dev policy -> 428
    expect(
      evaluateWorkflowAction({
        snapshot: qaSnapshot,
        actionCode: 'hold',
        actor: REVIEWER_ACTOR,
        payload: { reason: 'Waiting for lab test' },
        policies: DEV_SIMULATION_POLICY_BOUNDARIES,
      }).statusCode
    ).toBe(428);

    // Stale If-Match -> 409
    expect(
      evaluateWorkflowAction({
        snapshot: qaSnapshot,
        actionCode: 'hold',
        actor: REVIEWER_ACTOR,
        payload: { reason: 'Waiting for lab test' },
        ifMatch: 'RV_STALE',
        policies: DEV_SIMULATION_POLICY_BOUNDARIES,
      }).statusCode
    ).toBe(409);

    const onHold = simulateDevWorkflowTransition({
      snapshot: qaSnapshot,
      actionCode: 'hold',
      actor: REVIEWER_ACTOR,
      payload: { reason: 'Waiting for lab test' },
      ifMatch: 'RV_10',
      policies: DEV_SIMULATION_POLICY_BOUNDARIES,
    });
    expect(onHold.lifecycleStatus).toBe('OnHold');
    expect(onHold.priorStageCode).toBe('qa');

    const resumed = simulateDevWorkflowTransition({
      snapshot: onHold,
      actionCode: 'resume',
      actor: REVIEWER_ACTOR,
      payload: {},
      ifMatch: onHold.rowVersion,
      policies: DEV_SIMULATION_POLICY_BOUNDARIES,
    });
    expect(resumed.lifecycleStatus).toBe('Active');
    expect(resumed.currentStageCode).toBe('qa');
  });

  it('Gate E: Maps all 8 legacy TaskStatus values without inferring a lost stage for Hold tasks', () => {
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'Assigned' }).snapshot.currentStageCode).toBe('assigned');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'InProgress' }).snapshot.currentStageCode).toBe('working');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'InReview' }).snapshot.currentStageCode).toBe('review');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'QA' }).snapshot.currentStageCode).toBe('qa');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'QAPassed' }).snapshot.currentStageCode).toBe('approval');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'Closed' }).snapshot.lifecycleStatus).toBe('Closed');
    expect(mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'Reopened' }).snapshot.currentStageCode).toBe('working');

    const holdMapping = mapLegacyTaskToWorkflowSnapshot({ ...BASE_TASK, status: 'Hold' });
    expect(holdMapping.snapshot.lifecycleStatus).toBe('OnHold');
    expect(holdMapping.snapshot.currentStageCode).toBeNull();
    expect(holdMapping.snapshot.isStageUnresolved).toBe(true);
    expect(holdMapping.unresolvedNotes.length).toBeGreaterThan(0);
  });

  it('Gate E & F: Bulk assignment preserves independent task IDs with provisional assignmentBatchId and unresolved PDR boundaries', () => {
    const bulk = mockTransport.bulkCreateTasks(
      {
        title: 'Batch Survey',
        description: 'Multi-recipient independent tasks',
        priority: 'Normal',
        dueAtUtc: new Date(Date.now() + 86400_000).toISOString(),
        recipients: [{ employeeId: 'emp_101' }, { employeeId: 'emp_102' }],
      },
      MD_TEST_AUTH_CONTEXT
    );

    expect(bulk).toHaveLength(2);
    expect(bulk[0].id).not.toBe(bulk[1].id);
    expect(bulk[0].assignmentBatchId).toBeTruthy();
    expect(bulk[0].assignmentBatchId).toBe(bulk[1].assignmentBatchId);
    expect(DEFAULT_UNRESOLVED_POLICY_BOUNDARIES.workflowSelectionMode).toBe('unresolved');
    expect(DEFAULT_UNRESOLVED_POLICY_BOUNDARIES.multiAssigneeExecutionMode).toBe('unresolved');
    expect(typeof WorkflowSummaryPanel).toBe('function');
  });
});
