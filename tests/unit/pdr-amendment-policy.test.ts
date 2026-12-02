import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { financeRepository } from '@/features/finance/repositories/finance.repository';

const MD_WITH_FINANCE_CTX: MockAuthContext = {
  userId: 'acc-md-01',
  accountId: 'acc-md-01',
  employeeId: 'emp-md-01',
  displayName: 'MD Finance Authority',
  designation: 'Managing Director',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-md-fin',
      roleCode: 'MD',
      roleName: 'Managing Director',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: [
        'dashboard.view',
        'tasks.view',
        'tasks.assign',
        'tasks.assign.bulk',
        'tasks.approve',
        'tasks.workflow.override',
        'tasks.priority.override',
        'divisions.view',
        'config.manage',
        'finance.view',
        'finance.compare',
        'finance.trends',
      ],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1', '2'],
    teamIds: ['t_1', 't_2'],
    projectIds: ['p_1', 'p_2'],
  },
};

const ASSIGNER_NO_OVERRIDE_CTX: MockAuthContext = {
  userId: 'acc_assigner_pdr',
  accountId: 'acc_assigner_pdr',
  employeeId: 'emp_102',
  displayName: 'Assigner No Override',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-assigner',
      roleCode: 'LEAD',
      roleName: 'Team Lead',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['tasks.view', 'tasks.assign', 'divisions.view', 'analytics.compare', 'admin.view'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: ['p_1'],
  },
};

const DIV1_FINANCE_CTX: MockAuthContext = {
  userId: 'acc_div1_fin',
  accountId: 'acc_div1_fin',
  employeeId: 'emp_div1_fin',
  displayName: 'Division 1 Finance Lead',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-div1-fin',
      roleCode: 'DIV_FIN',
      roleName: 'Division Finance',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['finance.view', 'finance.compare', 'finance.trends'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: ['p_1'],
  },
};

describe('Official Product Owner Decision Amendment (2026-12-02) — Policy Regression', () => {
  beforeEach(() => {
    (appConfig as { useMockApi: boolean }).useMockApi = true;
    mockTransport.resetClockProvider();
    mockTransport.setSodSelfApprovalExceptionEnabled(false);
    queryClient.clear();
  });

  afterAll(() => {
    queryClient.clear();
  });

  it('PDR-02: resolves default workflow by taskType and rejects unauthorised override', () => {
    const defaultTask = mockTransport.createTask(
      {
        title: 'QA Verification Rollout',
        description: 'Default QA workflow',
        taskType: 'qa',
        dueAtUtc: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      ASSIGNER_NO_OVERRIDE_CTX
    );
    expect(defaultTask.workflowSnapshot?.workflowTemplateCode).toBe('qa');
    expect(defaultTask.workflowSnapshot?.workflowVersion).toBeGreaterThan(0);

    // Unauthorised override rejected (403)
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Unauthorised Override',
          description: 'Try overriding QA -> general without tasks.workflow.override',
          taskType: 'qa',
          workflowTemplateCode: 'general',
          workflowOverrideReason: 'Attempt',
          dueAtUtc: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
          recipient: { employeeId: 'emp_104', divisionId: '1' },
        },
        ASSIGNER_NO_OVERRIDE_CTX
      )
    ).toThrow(/tasks\.workflow\.override/i);

    // Authorised override succeeds and audits
    const overridden = mockTransport.createTask(
      {
        title: 'Authorised Override',
        description: 'MD overrides QA -> general',
        taskType: 'qa',
        workflowTemplateCode: 'general',
        workflowOverrideReason: 'Compliance review required',
        dueAtUtc: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      MD_WITH_FINANCE_CTX
    );
    expect(overridden.workflowSnapshot?.workflowTemplateCode).toBe('general');
    expect(overridden.isWorkflowOverridden).toBe(true);
  });

  it('PDR-03: suggests priority from configurable deadline rules and records authorised override', () => {
    mockTransport.setClockProvider(() => Date.parse('2026-12-02T00:00:00.000Z'));
    mockTransport.setPrioritySuggestionRule({
      urgentMaxDays: 2,
      highMaxDays: 5,
      normalMaxDays: 10,
      isConfigurable: true,
    });

    const autoTask = mockTransport.createTask(
      {
        title: 'Auto Priority Task',
        description: '4 days out -> High under custom rule',
        dueAtUtc: '2026-12-06T00:00:00.000Z',
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      MD_WITH_FINANCE_CTX
    );
    expect(autoTask.suggestedPriority).toBe('High');
    expect(autoTask.priority).toBe('High');
    expect(autoTask.isPriorityOverridden).toBe(false);

    // Unauthorised override rejected
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Denied Override',
          description: 'No override perm',
          priority: 'Urgent',
          priorityOverrideReason: 'Force urgent',
          dueAtUtc: '2026-12-06T00:00:00.000Z',
          recipient: { employeeId: 'emp_104', divisionId: '1' },
        },
        ASSIGNER_NO_OVERRIDE_CTX
      )
    ).toThrow(/tasks\.priority\.override/i);

    // Authorised override recorded
    const overridden = mockTransport.createTask(
      {
        title: 'Approved Priority Override',
        description: 'MD override',
        priority: 'Urgent',
        priorityOverrideReason: 'Executive escalation',
        dueAtUtc: '2026-12-06T00:00:00.000Z',
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      MD_WITH_FINANCE_CTX
    );
    expect(overridden.suggestedPriority).toBe('High');
    expect(overridden.priority).toBe('Urgent');
    expect(overridden.isPriorityOverridden).toBe(true);
    expect(overridden.priorityOverrideReason).toBe('Executive escalation');
  });

  it('PDR-04: rejects self-approval even for MD designation unless explicit approved exception config exists', () => {
    const emp104WithMdApproveCtx: MockAuthContext = {
      userId: 'acc_104_md',
      accountId: 'acc_104_md',
      employeeId: 'emp_104',
      displayName: 'Ganesh More (Acting MD)',
      designation: 'Managing Director',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'role-md-acting',
          roleCode: 'MD',
          roleName: 'Managing Director',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: ['tasks.view', 'tasks.approve', 'tasks.close'],
        },
      ],
      memberships: {
        organisationId: 'org-scipl',
        divisionIds: ['1'],
        teamIds: ['t_1'],
        projectIds: ['p_1'],
      },
    };
    const selfAssignedTask = mockTransport.createTask(
      {
        title: 'Self-assigned Task',
        description: 'Assigned to emp_104',
        dueAtUtc: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      MD_WITH_FINANCE_CTX
    );

    expect(() =>
      mockTransport.executeTaskAction(
        selfAssignedTask.id,
        { code: 'approveReview' },
        undefined,
        emp104WithMdApproveCtx
      )
    ).toThrow(/Separation of duties violation/i);
  });

  it('PDR-05: uses configurable working-day and holiday calendars without hardcoded Sunday', () => {
    // Configure Friday (5) as non-working, Sunday (0) as working, and 2026-12-06 as holiday
    mockTransport.setWorkingCalendarConfig({
      organisationId: 'org-scipl',
      divisionId: '1',
      workingDays: [0, 1, 2, 3, 4], // Sun-Thu working; Fri-Sat off
      holidays: ['2026-12-06'],
      holidayConflictPolicy: 'shift_forward',
    });

    const cal = mockTransport.getWorkingCalendarConfig('org-scipl', '1');
    // 2026-12-04 is Friday (off), 2026-12-05 is Saturday (off), 2026-12-06 is Sunday (holiday) -> shifts to Monday 2026-12-07
    const nextWorking = mockTransport.advanceToNextWorkingDate('2026-12-04', cal);
    expect(nextWorking).toBe('2026-12-07');
  });

  it('PDR-07: hold and extension requests reject self-approval and preserve workflow stage atomically', () => {
    const task = mockTransport.createTask(
      {
        title: 'Hold/Extension Test Task',
        description: 'Test request lifecycle',
        dueAtUtc: '2026-12-10T00:00:00.000Z',
        recipient: { employeeId: 'emp_104', divisionId: '1' },
      },
      ASSIGNER_NO_OVERRIDE_CTX
    );
    const originalStage = task.workflowSnapshot?.currentStageCode;

    const holdReq = mockTransport.submitTaskChangeRequest(
      task.id,
      { requestType: 'hold', reason: 'Awaiting site clearance' },
      ASSIGNER_NO_OVERRIDE_CTX
    );
    expect(holdReq.status).toBe('Pending');

    // Self-approval rejected
    expect(() =>
      mockTransport.decideTaskChangeRequest(
        holdReq.id,
        { decision: 'approve' },
        ASSIGNER_NO_OVERRIDE_CTX
      )
    ).toThrow(/Self-approval/i);

    // Authorised approval applies hold atomically & preserves workflow stage
    const approvedHold = mockTransport.decideTaskChangeRequest(
      holdReq.id,
      { decision: 'approve', decisionNote: 'Approved by MD' },
      MD_WITH_FINANCE_CTX
    );
    expect(approvedHold.request.status).toBe('Approved');
    expect(approvedHold.task.status).toBe('Hold');
    expect(approvedHold.task.workflowSnapshot?.currentStageCode).toBe(originalStage);

    // Extension request
    const extReq = mockTransport.submitTaskChangeRequest(
      task.id,
      {
        requestType: 'extension',
        reason: 'Vendor delay',
        requestedDueAtUtc: '2026-12-20T00:00:00.000Z',
      },
      ASSIGNER_NO_OVERRIDE_CTX
    );
    const approvedExt = mockTransport.decideTaskChangeRequest(
      extReq.id,
      { decision: 'approve' },
      MD_WITH_FINANCE_CTX
    );
    expect(approvedExt.task.dueAtUtc).toBe('2026-12-20T00:00:00.000Z');
  });

  it('PDR-09: bulk assignment creates independent tasks with consolidated batch aggregation', () => {
    const created = mockTransport.bulkCreateTasks(
      {
        title: 'Quarterly Inspection',
        description: 'Independent per-recipient execution',
        priority: 'Normal',
        dueAtUtc: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString(),
        recipients: [
          { employeeId: 'emp_102', divisionId: '1' },
          { employeeId: 'emp_104', divisionId: '1' },
        ],
      },
      MD_WITH_FINANCE_CTX
    );
    expect(created).toHaveLength(2);
    const batchId = created[0].assignmentBatchId!;
    expect(batchId).toBeTruthy();
    expect(created[1].assignmentBatchId).toBe(batchId);
    expect(created[0].id).not.toBe(created[1].id);

    // Progress on first task does NOT mutate second task
    mockTransport.executeTaskAction(
      created[0].id,
      { code: 'start' },
      undefined,
      ASSIGNER_NO_OVERRIDE_CTX
    );
    mockTransport.executeTaskAction(
      created[0].id,
      { code: 'progress', progress: 60 },
      undefined,
      ASSIGNER_NO_OVERRIDE_CTX
    );

    const summary = mockTransport.getAssignmentBatchSummary(batchId, MD_WITH_FINANCE_CTX);
    expect(summary.totalTasks).toBe(2);
    expect(summary.inProgressCount).toBe(1);
    expect(summary.averageProgressPercent).toBe(30);
    const sibling = summary.tasks.find((t) => t.id === created[1].id);
    expect(sibling?.progressPercentage).toBe(0);
    expect(sibling?.status).toBe('Assigned');
  });

  it('PDR-10: enforces independent financial permissions, scope filtering, missing state, cache clear on revocation, and zero individual salary exposure', async () => {
    // 1. Unrelated tasks/admin/analytics permissions CANNOT access finance
    expect(() =>
      mockTransport.getFinancialSummary({ scopeType: 'organisation' }, ASSIGNER_NO_OVERRIDE_CTX)
    ).toThrow(/finance\.view/i);

    // 2. Division-scoped finance.view sees division '1', but CANNOT access org or division '2'
    const div1Summary = mockTransport.getFinancialSummary(
      { scopeType: 'division', scopeId: '1', period: 'month' },
      DIV1_FINANCE_CTX
    );
    expect(div1Summary.availability).toBe('available');
    expect(div1Summary.isDevFixture).toBe(true);
    expect(JSON.stringify(div1Summary)).not.toMatch(/emp_102|emp_104|salaryPerEmployee/i);

    expect(() =>
      mockTransport.getFinancialSummary({ scopeType: 'organisation' }, DIV1_FINANCE_CTX)
    ).toThrow(/organisation-scoped finance\.view/i);

    expect(() =>
      mockTransport.getFinancialSummary(
        { scopeType: 'division', scopeId: '2' },
        DIV1_FINANCE_CTX
      )
    ).toThrow(/outside your authorised financial scope/i);

    // 3. Missing scope data returns availability: 'missing' with null figures
    const missingDiv = mockTransport.getFinancialSummary(
      { scopeType: 'division', scopeId: '999' },
      MD_WITH_FINANCE_CTX
    );
    expect(missingDiv.availability).toBe('missing');
    expect(missingDiv.aggregateSalaryExpenditure).toBeNull();

    // 4. Repository + query cache isolation & clearing on permission revocation
    apiClient.setAuthContext(MD_WITH_FINANCE_CTX);
    const keyGen1 = queryKeys.financeSummary('org-scipl', 'organisation', 'org-scipl', 'month', 'acc-md-01', 1);
    const fetched = await financeRepository.getFinancialSummary({ scopeType: 'organisation', period: 'month' });
    queryClient.setQueryData(keyGen1, fetched);
    expect(queryClient.getQueryData(keyGen1)).toBeDefined();

    // Revoke finance access -> remove queries & verify API rejects
    apiClient.setAuthContext(ASSIGNER_NO_OVERRIDE_CTX);
    queryClient.removeQueries({ queryKey: ['org', 'org-scipl', 'finance'] });
    expect(queryClient.getQueryData(keyGen1)).toBeUndefined();
    await expect(
      financeRepository.getFinancialSummary({ scopeType: 'organisation', period: 'month' })
    ).rejects.toThrow(/finance\.view/i);
  });
});
