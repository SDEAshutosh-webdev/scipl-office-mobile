import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryKeys } from '@/core/query/keys';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Sprint 3A Gate G — Scoped Access, Summary Contract & Isolation', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = originalUseMock;
  });

  it('enforces cross-organisation isolation on tasks, employees, and dashboard', () => {
    const wrongOrgCtx: MockAuthContext = {
      userId: 'acc_other',
      employeeId: 'emp_999',
      organisationId: 'org_other',
      roleAssignments: [
        {
          roleId: 'r1',
          roleCode: 'MD',
          scopeType: 'organisation',
          scopeId: 'org_other',
          capabilities: ['dashboard.view', 'tasks.view', 'employees.view', 'divisions.view'],
        },
      ],
      memberships: { organisationId: 'org_other', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(mockTransport.listTasks({}, wrongOrgCtx)).toEqual([]);
    expect(mockTransport.listEmployees({}, wrongOrgCtx)).toEqual([]);
    const dash = mockTransport.getDashboardHome('today', undefined, wrongOrgCtx);
    expect(dash.divisions).toEqual([]);
    expect(dash.people).toEqual([]);
  });

  it('enforces division-scoped manager restrictions and multiple simultaneous scoped roles', () => {
    const multiRoleCtx: MockAuthContext = {
      userId: 'acc_multi',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_tasks_div1',
          roleCode: 'TASK_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.view', 'divisions.view'],
        },
        {
          roleId: 'r_emp_div2',
          roleCode: 'HR_DIV2',
          scopeType: 'division',
          scopeId: '2',
          capabilities: ['employees.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1', '2'], teamIds: [], projectIds: [] },
    };

    const tasks = mockTransport.listTasks({}, multiRoleCtx);
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((t) => t.divisionName === 'Ward Infrastructure & Civil')).toBe(true);

    const employees = mockTransport.listEmployees({}, multiRoleCtx);
    expect(employees.length).toBeGreaterThan(0);
    expect(employees.every((e) => e.divisionId === '2')).toBe(true);
  });

  it('requires explicit self-task read permission and rejects implicit assignedTo/assignedBy bypass', () => {
    const noTaskCapCtx: MockAuthContext = {
      userId: 'acc_emp',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_basic',
          roleCode: 'BASIC',
          scopeType: 'self',
          scopeId: 'emp_101',
          capabilities: ['dashboard.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(mockTransport.listTasks({}, noTaskCapCtx)).toEqual([]);

    const explicitSelfCtx: MockAuthContext = {
      ...noTaskCapCtx,
      roleAssignments: [
        {
          roleId: 'r_self_task',
          roleCode: 'EMPLOYEE',
          scopeType: 'self',
          scopeId: 'emp_101',
          capabilities: ['tasks.read.self'],
        },
      ],
    };

    const selfTasks = mockTransport.listTasks({}, explicitSelfCtx);
    expect(selfTasks.length).toBeGreaterThan(0);
    expect(
      selfTasks.every((t) => t.assignedTo.id === 'emp_101' || t.assignedBy.id === 'emp_101')
    ).toBe(true);
  });

  it('denies employee directory access when user has division membership without employees.read/view', () => {
    const memberOnlyCtx: MockAuthContext = {
      userId: 'acc_mem',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_div_only',
          roleCode: 'VIEWER',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['dashboard.view', 'divisions.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(mockTransport.listEmployees({}, memberOnlyCtx)).toEqual([]);
    const dash = mockTransport.getDashboardHome('today', undefined, memberOnlyCtx);
    expect(dash.divisions.map((d) => d.id)).toEqual(['1']);
    expect(dash.people).toEqual([]);
    expect(dash.attendanceSummary.totalRecords).toBe(0);
  });

  it('blocks direct unauthorised task-ID access and nested timeline/comment/action endpoints with 403', () => {
    const scopedDiv1Ctx: MockAuthContext = {
      userId: 'acc_div1',
      employeeId: 'emp_999',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_div1',
          roleCode: 'DIV1_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    const allTasks = mockTransport.listTasks({}, MD_TEST_AUTH_CONTEXT);
    const outOfScopeTask = allTasks.find((t) => t.divisionName !== 'Ward Infrastructure & Civil');
    expect(outOfScopeTask).toBeDefined();

    if (outOfScopeTask) {
      expect(() => mockTransport.getTask(outOfScopeTask.id, scopedDiv1Ctx)).toThrow(/outside your authorised scope/i);
      expect(() => mockTransport.getTimeline(outOfScopeTask.id, scopedDiv1Ctx)).toThrow(/outside your authorised scope/i);
      expect(() => mockTransport.getComments(outOfScopeTask.id, scopedDiv1Ctx)).toThrow(/outside your authorised scope/i);
      expect(() => mockTransport.addComment(outOfScopeTask.id, 'test', scopedDiv1Ctx)).toThrow(/outside your authorised scope/i);
    }
  });

  it('computes authoritative GET /tasks/summary across all pages with identical list filter semantics', async () => {
    const page1 = mockTransport.paginate(mockTransport.listTasks({}, MD_TEST_AUTH_CONTEXT), undefined, 2);
    expect(page1.items).toHaveLength(2);
    expect(page1.nextCursor).toBe('2');

    const summary = await taskRepository.getTaskSummary({ divisionId: '1' });
    const filteredList = mockTransport.listTasks({ divisionId: '1' }, MD_TEST_AUTH_CONTEXT);
    expect(summary.total).toBe(filteredList.length);
    expect(summary.open + summary.closed).toBe(summary.total);
    expect(summary.hold).toBeLessThanOrEqual(summary.open);
    expect(summary.reopened).toBeLessThanOrEqual(summary.open);
  });

  it('changes query keys on permission revocation and blocks mock fallback when useMockApi is false', async () => {
    const kBefore = queryKeys.home('org_scipl', 'today', 'acc_1', 1, '1');
    const kAfter = queryKeys.home('org_scipl', 'today', 'acc_1', 2, '1');
    expect(kBefore).not.toEqual(kAfter);

    appConfig.useMockApi = false;
    await expect(apiClient.get('/tasks/summary')).rejects.toThrow();
  });
});
