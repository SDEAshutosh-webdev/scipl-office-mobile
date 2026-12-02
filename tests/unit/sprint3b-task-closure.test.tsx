import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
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
      capabilities: [
        'tasks.read.self',
        'tasks.progress',
        'tasks.execute',
        'tasks.attach',
        'tasks.hold',
        'tasks.extend',
        'notifications.read',
      ],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

const DESIGNATED_REVIEWER_CTX: MockAuthContext = {
  userId: 'acc_emp_102',
  employeeId: 'emp_102',
  displayName: 'Sneha Kulkarni',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_emp_102',
      roleCode: 'MANAGER',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: ['tasks.view', 'tasks.read', 'tasks.review', 'tasks.approve'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

describe('Gate F — Canonical Task Correctness & Review Queue Closure', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. Enforces single canonical execution boundary & compatible legacy alias mapping only', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Canonical Alias Test',
      description: 'Verify review/qa alias gating',
      priority: 'High',
      dueAtUtc: '2026-12-20T18:00:00Z',
      workflowTemplateCode: 'it',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    let current = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion);
    current = await taskRepository.executeTaskAction(current.id, { code: 'start' }, current.rowVersion);
    current = await taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion);
    expect(current.workflowSnapshot?.currentStageCode).toBe('review');

    // Incompatible alias at 'review' stage must fail 403
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    await expect(
      taskRepository.executeTaskAction(current.id, { code: 'passQA' }, current.rowVersion)
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      taskRepository.executeTaskAction(current.id, { code: 'close' }, current.rowVersion)
    ).rejects.toMatchObject({ status: 403 });

    // Compatible alias at 'review' stage succeeds and advances to 'qa'
    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'approveReview' },
      current.rowVersion
    );
    expect(current.workflowSnapshot?.currentStageCode).toBe('qa');
  });

  it('2. Maps Cancelled lifecycle to Cancelled status and excludes Cancelled from open summary counts', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const summaryBefore = await taskRepository.getTaskSummary();

    const created = await taskRepository.createTask({
      title: 'Gate F Cancel Lifecycle Test',
      description: 'Verify Cancelled mapping',
      priority: 'Normal',
      dueAtUtc: '2026-12-22T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    const cancelled = await taskRepository.executeTaskAction(
      created.id,
      { code: 'cancel', reason: 'Scope superseded' },
      created.rowVersion
    );
    expect(cancelled.status).toBe('Cancelled');
    expect(cancelled.workflowSnapshot?.lifecycleStatus).toBe('Cancelled');

    const summaryAfter = await taskRepository.getTaskSummary();
    expect(summaryAfter.total).toBe(summaryBefore.total + 1);
    expect(summaryAfter.open).toBe(summaryBefore.open);
  });

  it('3. Computes allowedActions per-read for the current actor without cross-actor leakage', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Per-Actor Permissions',
      description: 'Verify actor-specific allowedActions',
      priority: 'Normal',
      dueAtUtc: '2026-12-22T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    // Assignee reads task -> sees accept/start
    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    const assigneeView = await taskRepository.getTaskById(created.id);
    expect(assigneeView.allowedActions).toContain('accept');

    // Assignee executes accept -> returned task has assignee actions
    const accepted = await taskRepository.executeTaskAction(
      created.id,
      { code: 'accept' },
      created.rowVersion
    );
    expect(accepted.allowedActions).toContain('start');

    // Reviewer reads same task -> must NOT inherit assignee's 'start' action
    apiClient.setAuthContext(DESIGNATED_REVIEWER_CTX);
    const reviewerView = await taskRepository.getTaskById(created.id);
    expect(reviewerView.allowedActions).not.toContain('start');
    expect(reviewerView.allowedActions).not.toContain('submit');
  });

  it('4. Rejects missing If-Match with 428 and stale If-Match with 409 on canonical actions', () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = mockTransport.createTask(
      {
        title: 'Gate F If-Match Check',
        description: 'Verify 428 and 409',
        priority: 'Normal',
        dueAtUtc: '2026-12-22T18:00:00Z',
        workflowTemplateCode: 'general',
        recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
      },
      MD_TEST_AUTH_CONTEXT
    );

    expect(() =>
      mockTransport.executeTaskAction(
        created.id,
        { code: 'accept' },
        undefined,
        ASSIGNEE_101_CTX
      )
    ).toThrow(/If-Match|rowVersion/i);

    try {
      mockTransport.executeTaskAction(
        created.id,
        { code: 'accept' },
        undefined,
        ASSIGNEE_101_CTX
      );
    } catch (err: any) {
      expect(err.status).toBe(428);
    }

    try {
      mockTransport.executeTaskAction(
        created.id,
        { code: 'accept' },
        { ifMatch: 'STALE_RV' },
        ASSIGNEE_101_CTX
      );
    } catch (err: any) {
      expect(err.status).toBe(409);
    }
  });

  it('5. Associates real attachment records and validates attachmentId & checklistItemId', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Attachments & Checklist',
      description: 'Verify attach and check validation',
      priority: 'Normal',
      dueAtUtc: '2026-12-22T18:00:00Z',
      workflowTemplateCode: 'general',
      checklistItems: ['Verify site clearance'],
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'attach', attachmentId: '   ' },
        created.rowVersion
      )
    ).rejects.toMatchObject({ status: 400 });

    const uploaded = await taskRepository.uploadAttachment({
      name: 'culvert_evidence.pdf',
      sizeBytes: 2048,
      mimeType: 'application/pdf',
      localUri: 'file:///private/attachments/culvert_evidence.pdf',
    });
    const withAttachment = await taskRepository.executeTaskAction(
      created.id,
      {
        code: 'attach',
        attachmentId: uploaded.id,
      },
      created.rowVersion
    );
    expect(withAttachment.attachmentsCount).toBe(1);
    expect(withAttachment.attachments?.[0]?.name).toBe('culvert_evidence.pdf');

    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'check', checklistItemId: 'non_existent_item', completed: true },
        withAttachment.rowVersion
      )
    ).rejects.toMatchObject({ status: 400 });

    const itemId = withAttachment.workflowSnapshot!.checklistItems![0].id;
    const checked = await taskRepository.executeTaskAction(
      created.id,
      { code: 'check', checklistItemId: itemId, completed: true },
      withAttachment.rowVersion
    );
    expect(checked.workflowSnapshot?.checklistIncompleteCount).toBe(0);
  });

  it('6. Requires matching requestId for hold/extension decisions, validates extension date, and reconciles on terminal close', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Hold/Extension & Reconciliation',
      description: 'Verify requestId, date validation, and terminal reconciliation',
      priority: 'High',
      dueAtUtc: '2026-12-15T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    // Extension earlier than dueAtUtc must fail 400
    await expect(
      taskRepository.executeTaskAction(
        created.id,
        {
          code: 'requestExtension',
          requestedDueAtUtc: '2026-12-10T18:00:00Z',
          reason: 'Invalid earlier date',
        },
        created.rowVersion
      )
    ).rejects.toMatchObject({ status: 400 });

    // Valid extension request
    const extRequested = await taskRepository.executeTaskAction(
      created.id,
      {
        code: 'requestExtension',
        requestedDueAtUtc: '2026-12-20T18:00:00Z',
        reason: 'Waiting for survey',
      },
      created.rowVersion
    );
    const extReqId = extRequested.workflowSnapshot?.pendingRequests.extensionRequest?.requestId;
    expect(extReqId).toBeTruthy();

    // Missing or mismatched requestId fails
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'approveExtension' },
        extRequested.rowVersion
      )
    ).rejects.toMatchObject({ status: 400 });

    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'approveExtension', requestId: 'wrong_id' },
        extRequested.rowVersion
      )
    ).rejects.toMatchObject({ status: 409 });

    // Hold request created and then task cancelled -> pending hold & extension reconciled to Rejected
    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    const holdRequested = await taskRepository.executeTaskAction(
      created.id,
      { code: 'requestHold', reason: 'Site rain delay' },
      extRequested.rowVersion
    );

    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const cancelled = await taskRepository.executeTaskAction(
      created.id,
      { code: 'cancel', reason: 'Cancelled by MD' },
      holdRequested.rowVersion
    );
    expect(cancelled.workflowSnapshot?.pendingRequests.holdRequest?.status).toBe('Rejected');
    expect(cancelled.workflowSnapshot?.pendingRequests.extensionRequest?.status).toBe('Rejected');
  });

  it('7. Executes remind (notification + timeline) and stopRepeat (stops recurrence without cancelling task)', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Remind & StopRepeat',
      description: 'Verify remind and stopRepeat',
      priority: 'Normal',
      dueAtUtc: '2026-12-22T18:00:00Z',
      workflowTemplateCode: 'general',
      recurrence: { frequency: 'Weekly', interval: 1 },
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    const reminded = await taskRepository.executeTaskAction(
      created.id,
      { code: 'remind', reason: 'Please update status' },
      created.rowVersion
    );
    const assigneeNotifs = mockTransport.listNotifications(undefined, ASSIGNEE_101_CTX);
    expect(assigneeNotifs.some((n) => n.entityId === created.id && n.title.includes('Reminder'))).toBe(
      true
    );

    const stopped = await taskRepository.executeTaskAction(
      created.id,
      { code: 'stopRepeat' },
      reminded.rowVersion
    );
    expect(stopped.recurrenceLabel).toBe('Stopped');
    expect(stopped.status).not.toBe('Cancelled');
  });

  it('8. Authoritative review queue filters by actor capability, designated reviewer, and scope before pagination', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate F Review Queue Task',
      description: 'Verify review queue endpoint',
      priority: 'Urgent',
      dueAtUtc: '2026-12-22T18:00:00Z',
      workflowTemplateCode: 'it',
      designatedReviewers: { review: 'emp_102' },
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion);
    // Re-fetch to get latest rowVersion and submit
    const accepted = await taskRepository.getTaskById(created.id);
    const started = await taskRepository.executeTaskAction(accepted.id, { code: 'start' }, accepted.rowVersion);
    await taskRepository.executeTaskAction(started.id, { code: 'submit' }, started.rowVersion);

    // Assignee has no review/qa/approve capability -> review queue must NOT return this task
    const assigneeQueue = await taskRepository.getReviewQueuePage({ pageSize: 50 });
    expect(assigneeQueue.items.some((t) => t.id === created.id)).toBe(false);

    // Designated reviewer sees task in review queue & summary
    apiClient.setAuthContext(DESIGNATED_REVIEWER_CTX);
    const reviewerQueue = await taskRepository.getReviewQueuePage({ pageSize: 50 });
    expect(reviewerQueue.items.some((t) => t.id === created.id)).toBe(true);

    const reviewerSummary = await taskRepository.getReviewQueueSummary();
    expect(reviewerSummary.totalPending).toBeGreaterThanOrEqual(1);
    expect(reviewerSummary.reviewStageCount).toBeGreaterThanOrEqual(1);
  });
});
