import {
  evaluateWorkflowAction,
  getWorkflowTemplate,
  WORKFLOW_TEMPLATE_REGISTRY,
} from '@/shared/workflow';
import type { TaskWorkflowSnapshot } from '@/shared/workflow/workflow.types';

const makeSnapshot = (overrides?: Partial<TaskWorkflowSnapshot>): TaskWorkflowSnapshot => ({
  taskId: 'task-1',
  organisationId: 'org-1',
  workflowTemplateCode: 'it',
  workflowVersion: 1,
  currentStageCode: 'review',
  lifecycleStatus: 'Active',
  executionProgress: 50,
  pendingRequests: {},
  allowedActions: [],
  checklistIncompleteCount: 0,
  openDependenciesCount: 0,
  rowVersion: 'rv-1',
  ...overrides,
});

describe('Workflow Engine & Approved PDR Invariants', () => {
  it('exposes all 6 versioned V58 workflow templates', () => {
    expect(Object.keys(WORKFLOW_TEMPLATE_REGISTRY)).toEqual(
      expect.arrayContaining([
        'general@v1',
        'office@v1',
        'it@v1',
        'qa@v1',
        'survey@v1',
        'support@v1',
      ])
    );
    expect(getWorkflowTemplate('it', 1)?.stages).toEqual([
      'assigned',
      'accepted',
      'working',
      'review',
      'qa',
      'approval',
      'closed',
    ]);
  });

  it('enforces PDR-04 separation of duties (blocks assignee self-approval)', () => {
    const res = evaluateWorkflowAction({
      snapshot: makeSnapshot({ currentStageCode: 'review' }),
      actionCode: 'pass',
      mode: 'execution',
      ifMatch: 'rv-1',
      actor: {
        actorEmployeeId: 'emp-dev',
        organisationId: 'org-1',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
    });
    expect(res.allowed).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it('allows designated reviewer to pass review stage with matching rowVersion', () => {
    const res = evaluateWorkflowAction({
      snapshot: makeSnapshot({ currentStageCode: 'review' }),
      actionCode: 'pass',
      mode: 'execution',
      ifMatch: 'rv-1',
      actor: {
        actorEmployeeId: 'emp-reviewer',
        organisationId: 'org-1',
        isAssignee: false,
        isAssigner: true,
        hasTaskScopeAccess: true,
        hasCapability: (cap) => cap === 'tasks.review' || cap === 'tasks.approve',
      },
    });
    expect(res.allowed).toBe(true);
    expect(res.nextStage).toBe('qa');
  });

  it('enforces If-Match rowVersion precondition on state-mutating actions', () => {
    const missing = evaluateWorkflowAction({
      snapshot: makeSnapshot({ currentStageCode: 'assigned' }),
      actionCode: 'accept',
      mode: 'execution',
      actor: {
        actorEmployeeId: 'emp-dev',
        organisationId: 'org-1',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: (cap) => cap === 'tasks.progress',
      },
    });
    expect(missing.allowed).toBe(false);
    expect(missing.statusCode).toBe(428);

    const stale = evaluateWorkflowAction({
      snapshot: makeSnapshot({ currentStageCode: 'assigned', rowVersion: 'rv-2' }),
      actionCode: 'accept',
      mode: 'execution',
      ifMatch: 'rv-1',
      actor: {
        actorEmployeeId: 'emp-dev',
        organisationId: 'org-1',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: (cap) => cap === 'tasks.progress',
      },
    });
    expect(stale.allowed).toBe(false);
    expect(stale.statusCode).toBe(409);
  });

  it('enforces PDR-07 hold request and authority approval separation', () => {
    const reqHold = evaluateWorkflowAction({
      snapshot: makeSnapshot({ currentStageCode: 'working' }),
      actionCode: 'requestHold',
      mode: 'execution',
      payload: { reason: 'Waiting for client input' },
      ifMatch: 'rv-1',
      policies: {
        workflowSelectionMode: 'division_default',
        autoPriorityEnabled: true,
        enforceSeparationOfDuties: true,
        workingDayCalendarMode: 'working_days',
        holdExtensionAuthority: 'manager_approval',
        checklistDependencyGateMode: 'warning_only',
        multiAssigneeExecutionMode: 'independent_batch',
      },
      actor: {
        actorEmployeeId: 'emp-dev',
        organisationId: 'org-1',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: (cap) => cap === 'tasks.progress',
      },
    });
    expect(reqHold.allowed).toBe(true);

    const selfApproveHold = evaluateWorkflowAction({
      snapshot: makeSnapshot({
        currentStageCode: 'working',
        pendingRequests: {
          holdRequest: {
            requestId: 'hr-1',
            status: 'Pending',
            requestedBy: 'emp-dev',
            requestedAtUtc: '2026-12-14T00:00:00Z',
            reason: 'Waiting for client input',
          },
        },
      }),
      actionCode: 'approveHold',
      mode: 'execution',
      payload: { requestId: 'hr-1' },
      ifMatch: 'rv-1',
      policies: {
        workflowSelectionMode: 'division_default',
        autoPriorityEnabled: true,
        enforceSeparationOfDuties: true,
        workingDayCalendarMode: 'working_days',
        holdExtensionAuthority: 'manager_approval',
        checklistDependencyGateMode: 'warning_only',
        multiAssigneeExecutionMode: 'independent_batch',
      },
      actor: {
        actorEmployeeId: 'emp-dev',
        organisationId: 'org-1',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: (cap) => cap === 'tasks.hold' || cap === 'tasks.approve',
      },
    });
    expect(selfApproveHold.allowed).toBe(false);
    expect(selfApproveHold.statusCode).toBe(403);
  });
});
