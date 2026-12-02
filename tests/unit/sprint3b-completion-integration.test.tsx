import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import {
  DEFAULT_UNRESOLVED_POLICY_BOUNDARIES,
  evaluateWorkflowAction,
  getWorkflowTemplate,
  resolveTaskWorkflowSnapshot,
  TaskWorkflowSnapshot,
} from '@/features/tasks/workflow';
import { WorkflowSummaryPanel } from '@/features/tasks/components/WorkflowSummaryPanel';
import { StageTracker } from '@/design-system/components/StageTracker';
import { i18n } from '@/i18n';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

const ASSIGNEE_101_CTX: MockAuthContext = {
  userId: 'acc_emp_101',
  employeeId: 'emp_101',
  displayName: 'Mahesh Gaikwad',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_emp_101',
      roleCode: 'EMPLOYEE',
      scopeType: 'self',
      scopeId: 'emp_101',
      capabilities: ['tasks.read.self', 'tasks.progress', 'tasks.execute', 'tasks.hold', 'tasks.extend'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

describe('Sprint 3B Completion — Canonical Workflow Execution & Visual Alignment', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
    i18n.setLanguage('en');
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. Executes full IT development workflow via repository & mockTransport with separation of duties', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'IT Auth Module',
      description: 'Implement token rotation',
      priority: 'High',
      dueAtUtc: '2026-12-10T10:00:00Z',
      workflowTemplateCode: 'it',
      checklistItems: ['Unit tests', 'Security check'],
      designatedReviewers: { review: MD_TEST_AUTH_CONTEXT.employeeId },
      recipient: { employeeId: 'emp_101', divisionId: '1' },
    });

    expect(created.workflowSnapshot?.workflowTemplateCode).toBe('it');
    expect(created.workflowSnapshot?.currentStageCode).toBe('assigned');
    expect(created.workflowSnapshot?.checklistIncompleteCount).toBe(2);

    // Assignee executes accept -> start -> check -> progress(100) -> submit
    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    let current = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('accepted');

    current = await taskRepository.executeTaskAction(current.id, { code: 'start' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('working');

    const chk0 = current.workflowSnapshot!.checklistItems![0].id;
    const chk1 = current.workflowSnapshot!.checklistItems![1].id;
    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'check', checklistItemId: chk0, completed: true },
      current.rowVersion
    );
    expect(current.workflowSnapshot?.checklistIncompleteCount).toBe(1);

    // Checklist gate blocks submit while chk1 is incomplete
    await expect(
      taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion)
    ).rejects.toMatchObject({ status: 409 });

    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'check', checklistItemId: chk1, completed: true },
      current.rowVersion
    );
    expect(current.workflowSnapshot?.checklistIncompleteCount).toBe(0);

    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'progress', progress: 100 },
      current.rowVersion
    );
    expect(current.progressPercentage).toBe(100);

    current = await taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('review');
    expect(current.workflowSnapshot?.lifecycleStatus).toBe('Active');

    // Broad MD capability cannot bypass designated reviewer if non-designated
    const otherReviewerCtx: MockAuthContext = {
      ...MD_TEST_AUTH_CONTEXT,
      employeeId: 'emp_other_mgr',
    };
    apiClient.setAuthContext(otherReviewerCtx);
    await expect(
      taskRepository.executeTaskAction(current.id, { code: 'pass' }, current.rowVersion)
    ).rejects.toMatchObject({ status: 403 });

    // Designated reviewer passes review -> qa -> approval -> closed
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    current = await taskRepository.executeTaskAction(current.id, { code: 'pass' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('qa');

    current = await taskRepository.executeTaskAction(current.id, { code: 'pass' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('approval');

    current = await taskRepository.executeTaskAction(current.id, { code: 'pass' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('closed');
    expect(current.workflowSnapshot?.lifecycleStatus).toBe('Closed');
  });

  it('2. Enforces actor relationship, wrong stage, unknown template version, missing metadata & unresolved policies', () => {
    const validSnap: TaskWorkflowSnapshot = {
      taskId: 'tsk_guard',
      organisationId: 'org-scipl',
      workflowTemplateCode: 'survey',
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

    // Broad manager capability cannot bypass assignee-only 'accept'
    const mgrRes = evaluateWorkflowAction({
      snapshot: validSnap,
      actionCode: 'accept',
      actor: {
        actorEmployeeId: 'emp-md-01',
        organisationId: 'org-scipl',
        isAssignee: false,
        isAssigner: true,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
      mode: 'execution',
      ifMatch: 'RV_1',
    });
    expect(mgrRes.allowed).toBe(false);
    expect(mgrRes.statusCode).toBe(403);

    // Unknown template version -> 400
    expect(getWorkflowTemplate('survey', 42)).toBeNull();
    const unknownTpl = evaluateWorkflowAction({
      snapshot: { ...validSnap, workflowVersion: 42 },
      actionCode: 'accept',
      actor: {
        actorEmployeeId: 'emp_101',
        organisationId: 'org-scipl',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
      mode: 'execution',
      ifMatch: 'RV_1',
    });
    expect(unknownTpl.statusCode).toBe(400);

    // Stage not in pinned template ('qc' is not in 'general@v1') -> 400
    const badStage = evaluateWorkflowAction({
      snapshot: { ...validSnap, workflowTemplateCode: 'general', currentStageCode: 'qc' },
      actionCode: 'pass',
      actor: {
        actorEmployeeId: 'emp-md-01',
        organisationId: 'org-scipl',
        isAssignee: false,
        isAssigner: true,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
      mode: 'execution',
      ifMatch: 'RV_1',
    });
    expect(badStage.statusCode).toBe(400);

    // Missing progress metadata even when payload omitted in execution mode -> 400
    const missingProgress = evaluateWorkflowAction({
      snapshot: { ...validSnap, currentStageCode: 'working' },
      actionCode: 'progress',
      actor: {
        actorEmployeeId: 'emp_101',
        organisationId: 'org-scipl',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
      mode: 'execution',
      ifMatch: 'RV_1',
    });
    expect(missingProgress.statusCode).toBe(400);

    // Unresolved PDR-07 policy blocks hold/extension in default policy mode -> 403
    const unresolvedHold = evaluateWorkflowAction({
      snapshot: { ...validSnap, currentStageCode: 'working' },
      actionCode: 'requestHold',
      actor: {
        actorEmployeeId: 'emp_101',
        organisationId: 'org-scipl',
        isAssignee: true,
        isAssigner: false,
        hasTaskScopeAccess: true,
        hasCapability: () => true,
      },
      mode: 'execution',
      payload: { reason: 'Need permit' },
      ifMatch: 'RV_1',
      policies: DEFAULT_UNRESOLVED_POLICY_BOUNDARIES,
    });
    expect(unresolvedHold.statusCode).toBe(403);
  });

  it('3. Hold/Extension request approval, duplicate rejection, atomic dueAtUtc update, and stopRepeat without cancelling', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Survey Field Task',
      description: 'Boundary check',
      priority: 'Normal',
      dueAtUtc: '2026-12-05T10:00:00Z',
      workflowTemplateCode: 'survey',
      recipient: { employeeId: 'emp_101', divisionId: '1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    let current = await taskRepository.executeTaskAction(created.id, { code: 'start' }, created.rowVersion);

    // Request extension
    const requestedDue = '2026-12-12T18:00:00Z';
    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'requestExtension', reason: 'Monsoon delay', requestedDueAtUtc: requestedDue },
      current.rowVersion
    );
    expect(current.workflowSnapshot?.pendingRequests.extensionRequest?.status).toBe('Pending');

    // Duplicate extension request rejected (409)
    await expect(
      taskRepository.executeTaskAction(
        current.id,
        { code: 'requestExtension', reason: 'Duplicate', requestedDueAtUtc: requestedDue },
        current.rowVersion
      )
    ).rejects.toMatchObject({ status: 409 });

    // Manager approves extension -> dueAtUtc updated atomically
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    current = await taskRepository.executeTaskAction(
      current.id,
      {
        code: 'approveExtension',
        requestId: current.workflowSnapshot?.pendingRequests.extensionRequest?.requestId,
      },
      current.rowVersion
    );
    expect(current.dueAtUtc).toBe(requestedDue);
    expect(current.workflowSnapshot?.pendingRequests.extensionRequest?.status).toBe('Approved');

    // stopRepeat updates recurrenceLabel without cancelling task
    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'stopRepeat' },
      current.rowVersion
    );
    expect(current.recurrenceLabel).toBe('Stopped');
    expect(current.workflowSnapshot?.lifecycleStatus).toBe('Active');
  });

  it('4. Idempotent retry via repository does not execute twice or duplicate timeline', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Idempotent Repo Task',
      description: 'Verify single timeline entry on retry',
      priority: 'Normal',
      dueAtUtc: '2026-12-05T10:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    const key = `repo-idem-${Date.now()}`;
    const first = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion, key);
    const tlCountAfterFirst = mockTransport.getTimeline(created.id, ASSIGNEE_101_CTX).length;

    const retry = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion, key);
    const tlCountAfterRetry = mockTransport.getTimeline(created.id, ASSIGNEE_101_CTX).length;

    expect(retry.workflowSnapshot?.currentStageCode).toBe(first.workflowSnapshot?.currentStageCode);
    expect(tlCountAfterRetry).toBe(tlCountAfterFirst);
  });

  it('5. resolveTaskWorkflowSnapshot prefers authoritative snapshot over legacy status and localizes MR/EN', () => {
    const task = mockTransport.createTask(
      {
        title: 'Authoritative Snapshot Task',
        description: 'No legacy re-derivation',
        priority: 'Normal',
        dueAtUtc: '2026-12-08T10:00:00Z',
        workflowTemplateCode: 'office',
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      },
      MD_TEST_AUTH_CONTEXT
    );

    const resolved = resolveTaskWorkflowSnapshot(task);
    expect(resolved.workflowTemplateCode).toBe('office');
    expect(resolved.isProvisionalLegacySnapshot).toBe(false);

    i18n.setLanguage('mr');
    expect(i18n.t('workflow.stages.approval')).toBe('मान्यता');
    expect(i18n.t('workflow.lifecycle.OnHold')).toBe('थांबवलेले');
    expect(typeof WorkflowSummaryPanel).toBe('function');
    expect(typeof StageTracker).toBe('function');
  });
});
