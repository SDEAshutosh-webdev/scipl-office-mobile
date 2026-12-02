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
      ],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

const REVOKED_REVIEWER_CTX: MockAuthContext = {
  userId: 'acc_emp_102',
  employeeId: 'emp_102',
  displayName: 'Sneha Kulkarni',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_emp_102_view',
      roleCode: 'VIEWER',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: ['tasks.view', 'tasks.read'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

const DIVISION_ONLY_CTX: MockAuthContext = {
  userId: 'acc_div_only',
  employeeId: 'emp_102',
  displayName: 'Sneha Kulkarni',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_div_only',
      roleCode: 'DIV_VIEWER',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['divisions.view'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
};

const ORG_BETA_CTX: MockAuthContext = {
  userId: 'acc_beta_1',
  employeeId: 'emp_beta_1',
  displayName: 'Beta Admin',
  organisationId: 'org-beta',
  roleAssignments: [
    {
      roleId: 'r_beta_admin',
      roleCode: 'ADMIN',
      scopeType: 'organisation',
      scopeId: 'org-beta',
      capabilities: ['tasks.view', 'tasks.read', 'tasks.assign', 'tasks.attach', 'tasks.review'],
    },
  ],
  memberships: { organisationId: 'org-beta', divisionIds: ['div-beta-1'], teamIds: [], projectIds: [] },
};

describe('Gate C — Mandatory Task & Organisation Acceptance', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. Associates server-verified attachments and rejects unknown, foreign, and duplicate attachment IDs', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate C Attachment Integrity',
      description: 'Verify server attachment ID enforcement',
      priority: 'Normal',
      dueAtUtc: '2026-12-25T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    // Reject unknown client-fabricated ID
    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'attach', attachmentId: 'client_fake_123' },
        created.rowVersion
      )
    ).rejects.toMatchObject({ status: 404 });

    // Upload in org-beta -> rejected as 403 foreign attachment on org-scipl task
    apiClient.setAuthContext(ORG_BETA_CTX);
    const betaUpload = await taskRepository.uploadAttachment({
      name: 'foreign.pdf',
      sizeBytes: 1024,
      mimeType: 'application/pdf',
      localUri: 'file:///private/attachments/foreign.pdf',
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'attach', attachmentId: betaUpload.id },
        created.rowVersion
      )
    ).rejects.toMatchObject({ status: 403 });

    // Upload in org-scipl -> succeeds, and duplicate attach -> 409
    const validUpload = await taskRepository.uploadAttachment({
      name: 'verified_site_doc.pdf',
      sizeBytes: 4096,
      mimeType: 'application/pdf',
      localUri: 'file:///private/attachments/verified_site_doc.pdf',
    });
    const attached = await taskRepository.executeTaskAction(
      created.id,
      { code: 'attach', attachmentId: validUpload.id },
      created.rowVersion
    );
    expect(attached.attachmentsCount).toBe(1);
    expect(attached.attachments?.[0]?.id).toBe(validUpload.id);

    await expect(
      taskRepository.executeTaskAction(
        created.id,
        { code: 'attach', attachmentId: validUpload.id },
        attached.rowVersion
      )
    ).rejects.toMatchObject({ status: 409 });
  });

  it('2. Preserves workflow template, reviewers & checklist on recurring tasks and stops future occurrences on stopRepeat', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const recurRes = mockTransport.createRecurringTasks(
      {
        title: 'Gate C Weekly Inspection',
        description: 'Preserve workflow metadata on recurring occurrences',
        priority: 'High',
        workflowTemplateCode: 'it',
        designatedReviewers: { review: 'emp_102', qa: 'emp_1' },
        checklistItems: ['Check pump pressure'],
        recipients: [{ employeeId: 'emp_101', divisionId: '1', teamId: 't_1' }],
        schedule: { frequency: 'Weekly', interval: 1, startTime: '09:00' },
      },
      MD_TEST_AUTH_CONTEXT
    );

    const firstTask = recurRes.tasks[0];
    expect(firstTask.workflowSnapshot?.workflowTemplateCode).toBe('it');
    expect(firstTask.workflowSnapshot?.designatedReviewers).toEqual({
      review: 'emp_102',
      qa: 'emp_1',
    });
    expect(firstTask.workflowSnapshot?.checklistItems?.[0]?.label).toBe('Check pump pressure');
    expect(firstTask.recurrenceScheduleId).toBe(recurRes.scheduleId);

    const stopped = await taskRepository.executeTaskAction(
      firstTask.id,
      { code: 'stopRepeat' },
      firstTask.rowVersion
    );
    expect(stopped.recurrenceLabel).toBe('Stopped');
    expect(stopped.status).not.toBe('Cancelled');

    // Future occurrence generation must fail 409 once stopped
    expect(() =>
      mockTransport.generateNextRecurringOccurrence(recurRes.scheduleId, MD_TEST_AUTH_CONTEXT)
    ).toThrow(/stopped/i);
  });

  it('3. Excludes revoked reviewer from review queue and enforces independent stage reviewers & separation of duties', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);

    // Separation of duties: assignee cannot be designated reviewer
    await expect(
      taskRepository.createTask({
        title: 'Gate C SoD Violation',
        description: 'Assignee as reviewer must fail',
        priority: 'Normal',
        dueAtUtc: '2026-12-25T18:00:00Z',
        workflowTemplateCode: 'it',
        designatedReviewers: { review: 'emp_101' },
        recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
      })
    ).rejects.toMatchObject({ status: 400 });

    const created = await taskRepository.createTask({
      title: 'Gate C Reviewer Revocation',
      description: 'Verify actor-specific eligibility without ID fallback',
      priority: 'High',
      dueAtUtc: '2026-12-25T18:00:00Z',
      workflowTemplateCode: 'it',
      designatedReviewers: { review: 'emp_102', qa: 'emp_1' },
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    let current = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion);
    current = await taskRepository.executeTaskAction(current.id, { code: 'start' }, current.rowVersion);
    await taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion);

    // emp_102 is designated reviewer in snapshot, but lacks tasks.review capability -> MUST NOT appear in queue
    apiClient.setAuthContext(REVOKED_REVIEWER_CTX);
    const queue = await taskRepository.getReviewQueuePage({ pageSize: 50 });
    expect(queue.items.some((t) => t.id === created.id)).toBe(false);
  });

  it('4. Tracks explicit reopen metadata distinct from stage rejection and keeps Reopen KPI consistent', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const created = await taskRepository.createTask({
      title: 'Gate C Reopen KPI Consistency',
      description: 'Distinguish reject vs reopen',
      priority: 'Normal',
      dueAtUtc: '2026-12-25T18:00:00Z',
      workflowTemplateCode: 'office',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    let current = await taskRepository.executeTaskAction(created.id, { code: 'accept' }, created.rowVersion);
    current = await taskRepository.executeTaskAction(current.id, { code: 'start' }, current.rowVersion);
    current = await taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion);

    // Stage rejection -> returns to working (InProgress), NOT Reopened
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'reject', reason: 'Missing photo' },
      current.rowVersion
    );
    expect(current.status).toBe('InProgress');
    expect(current.reopenedCount).toBe(0);

    // Resubmit and pass review -> approval -> close, then reopen -> Reopened status + reopenedCount = 1
    apiClient.setAuthContext(ASSIGNEE_101_CTX);
    current = await taskRepository.executeTaskAction(current.id, { code: 'submit' }, current.rowVersion);
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    current = await taskRepository.executeTaskAction(current.id, { code: 'pass' }, current.rowVersion);
    expect(current.status).toBe('Closed');

    current = await taskRepository.executeTaskAction(
      current.id,
      { code: 'reopen', reason: 'Follow-up required' },
      current.rowVersion
    );
    expect(current.status).toBe('Reopened');
    expect(current.isReopened).toBe(true);
    expect(current.reopenedCount).toBe(1);
  });

  it('5. Computes zero-task team summaries, project-specific assignment & summaries, and strips restricted division overview fields', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);

    // Zero-task team (t_4 in division 1) must return 0, never division total
    const divSummary = await taskRepository.getTaskSummary({ divisionId: '1' });
    const zeroTeamSummary = await taskRepository.getTaskSummary({ teamId: 't_4' });
    expect(divSummary.total).toBeGreaterThan(0);
    expect(zeroTeamSummary.total).toBe(0);

    // Project-specific task assignment & summary
    const projTask = await taskRepository.createTask({
      title: 'Gate C Project Scoped Task',
      description: 'Verify projectId context preserved',
      priority: 'Normal',
      dueAtUtc: '2026-12-25T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1', projectId: 'p_2' },
    });
    expect(projTask.projectName).toBeTruthy();

    const projSummary = await taskRepository.getTaskSummary({ projectId: 'p_2' });
    expect(projSummary.total).toBeGreaterThanOrEqual(1);

    // Restricted division viewer without attendance/people permissions must not receive fabricated SC-LEAD or attendance counts
    const restrictedOverview = mockTransport.getDivisionOverview('1', 'today', DIVISION_ONLY_CTX);
    expect(restrictedOverview.leaders).toEqual([]);
    expect(restrictedOverview.people).toEqual([]);
    expect(restrictedOverview.attendanceSummary).toBeNull();
    expect(restrictedOverview.isAttendanceRestricted).toBe(true);
    expect(restrictedOverview.tasks).toEqual([]);
  });
});
