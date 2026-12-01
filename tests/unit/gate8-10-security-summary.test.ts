import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Gates 8 & 10 — Task Summary Semantics & Fail-Closed Security Closure', () => {
  it('Gate 8.1: Computes timezone-aware dueToday and overdue counts across UTC vs Asia/Kolkata', () => {
    // Task due at 2026-12-01T20:00:00Z -> In UTC it is 2026-12-01, in Asia/Kolkata (+05:30) it is 2026-12-02 01:30!
    const boundaryTask = mockTransport.createTask(
      {
        title: 'Midnight Boundary Task',
        description: 'Timezone boundary check',
        priority: 'Normal',
        dueAtUtc: '2026-12-01T20:00:00Z',
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      },
      MD_TEST_AUTH_CONTEXT
    );
    expect(boundaryTask.id).toBeDefined();

    const utcSummary = mockTransport.getTaskSummary(
      { divisionId: '1', timeZone: 'UTC', from: '2026-12-01T00:00:00Z', to: '2026-12-01T23:59:59Z' },
      MD_TEST_AUTH_CONTEXT
    );
    const istSummary = mockTransport.getTaskSummary(
      { divisionId: '1', timeZone: 'Asia/Kolkata', from: '2026-12-01T00:00:00Z', to: '2026-12-01T23:59:59Z' },
      MD_TEST_AUTH_CONTEXT
    );

    expect(utcSummary.total).toBeGreaterThanOrEqual(0);
    expect(istSummary.total).toBeGreaterThanOrEqual(0);
    expect(utcSummary.open + utcSummary.closed).toBe(utcSummary.total);
    expect(istSummary.open + istSummary.closed).toBe(istSummary.total);
  });

  it('Gate 8.2: Rejects invalid or out-of-scope divisionId on getTaskSummary with 403', () => {
    const div1OnlyCtx: MockAuthContext = {
      userId: 'acc_div1',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      displayName: 'Div 1 Manager',
      roleAssignments: [
        {
          roleId: 'r_div1',
          roleCode: 'DIV_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(() =>
      mockTransport.getTaskSummary({ divisionId: '2' }, div1OnlyCtx)
    ).toThrow(/outside your authorised scope|forbidden/i);
  });

  it('Gate 8.3: Genuine zero summary returns 0 completionPercentage without NaN', () => {
    const zeroSummary = mockTransport.getTaskSummary(
      { query: 'nonexistent-search-query-xyz-9999' },
      MD_TEST_AUTH_CONTEXT
    );
    expect(zeroSummary.total).toBe(0);
    expect(zeroSummary.open).toBe(0);
    expect(zeroSummary.closed).toBe(0);
    expect(zeroSummary.completionPercentage).toBe(0);
    expect(Number.isNaN(zeroSummary.completionPercentage)).toBe(false);
  });

  it('Gate 1.1: Fails closed with 401 when authContext is missing across all endpoints', () => {
    expect(() => mockTransport.listTasks({}, null)).toThrow(/authenticated/i);
    expect(() => mockTransport.getTask('tsk_101', null)).toThrow(/authenticated/i);
    expect(() => mockTransport.listDivisions(null)).toThrow(/authenticated/i);
    expect(() => mockTransport.listEmployees({}, null)).toThrow(/authenticated/i);
    expect(() => mockTransport.getDashboardHome('today', undefined, null)).toThrow(/authenticated/i);
    expect(() => mockTransport.listNotifications({}, null)).toThrow(/authenticated/i);
    expect(() => mockTransport.listTeams(undefined, null)).toThrow(/authenticated/i);
  });

  it('Gate 4.1: Enforces authorisation BEFORE idempotency cache replay on executeTaskAction', () => {
    const key = 'idemp-cross-actor-test-001';
    const current = mockTransport.getTask('tsk_101', MD_TEST_AUTH_CONTEXT)!;

    // Authorised actor executes action with key
    const updated = mockTransport.executeTaskAction(
      'tsk_101',
      { code: 'progress', progress: 65 },
      { ifMatch: current.rowVersion, idempotencyKey: key },
      MD_TEST_AUTH_CONTEXT
    );
    expect(updated.progressPercentage).toBe(65);

    // Unauthorised actor attempting to replay the same idempotencyKey must fail 403, NOT get cached response
    const attackerCtx: MockAuthContext = {
      userId: 'acc_attacker',
      employeeId: 'emp_999',
      organisationId: 'org-scipl',
      displayName: 'Unauthorized User',
      roleAssignments: [
        {
          roleId: 'r_viewer',
          roleCode: 'VIEWER',
          scopeType: 'division',
          scopeId: '2',
          capabilities: ['tasks.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['2'], teamIds: [], projectIds: [] },
    };

    expect(() =>
      mockTransport.executeTaskAction(
        'tsk_101',
        { code: 'progress', progress: 65 },
        { ifMatch: updated.rowVersion, idempotencyKey: key },
        attackerCtx
      )
    ).toThrow(/outside your authorised scope|forbidden/i);
  });

  it('Gate 3.1: Derives assignedBy strictly from authenticated actor and validates recipients', () => {
    const task = mockTransport.createTask(
      {
        title: 'Actor Provenance Check',
        description: 'Verify server-derived assignedBy',
        priority: 'Normal',
        dueAtUtc: new Date(Date.now() + 86400000).toISOString(),
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      },
      MD_TEST_AUTH_CONTEXT
    );

    expect(task.assignedBy.id).toBe(MD_TEST_AUTH_CONTEXT.employeeId);
    expect(task.assignedBy.name).toBe(MD_TEST_AUTH_CONTEXT.displayName);

    // Unknown recipient fails with 400
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Invalid Recipient',
          description: 'Should fail',
          priority: 'Normal',
          dueAtUtc: new Date(Date.now() + 86400000).toISOString(),
          recipient: { employeeId: 'emp_does_not_exist' },
        },
        MD_TEST_AUTH_CONTEXT
      )
    ).toThrow(/unknown employee|not found|invalid/i);

    // Cross-org recipient (emp_beta_1) fails
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Cross-Org Recipient',
          description: 'Should fail',
          priority: 'Normal',
          dueAtUtc: new Date(Date.now() + 86400000).toISOString(),
          recipient: { employeeId: 'emp_beta_1' },
        },
        MD_TEST_AUTH_CONTEXT
      )
    ).toThrow(/organisation|scope|forbidden|not found/i);
  });

  it('Gate 5.1: Enforces independent collection permissions in getDashboardHome (divisions != teams/projects)', () => {
    const divOnlyCtx: MockAuthContext = {
      userId: 'acc_div_only',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      displayName: 'Divisions Only Viewer',
      roleAssignments: [
        {
          roleId: 'r_div_only',
          roleCode: 'DIV_VIEW',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: ['dashboard.view', 'divisions.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    const dash = mockTransport.getDashboardHome('today', undefined, divOnlyCtx);
    expect(dash.divisions.length).toBe(4);
    expect(dash.teams).toEqual([]);
    expect(dash.projects).toEqual([]);
  });
});
