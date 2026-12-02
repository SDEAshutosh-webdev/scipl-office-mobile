import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

const DIVISION_ONLY_CTX: MockAuthContext = {
  userId: 'acc_div_view',
  employeeId: 'emp_102',
  displayName: 'Sneha Kulkarni',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_div_only',
      roleCode: 'VIEWER',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['divisions.view', 'tasks.view', 'tasks.read'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t1'], projectIds: [] },
};

describe('Sprint 3C — Organisation & People Experience (Gates G & H)', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. Enforces independent people permission and scoped cursor pagination for 1,000+ employee readiness', () => {
    // Division-only viewer without employees.read/employees.view receives empty employee directory
    expect(mockTransport.listEmployees(undefined, DIVISION_ONLY_CTX)).toEqual([]);

    // Authorised MD can cursor-paginate employee directory with division filter
    const page1 = mockTransport.paginate(
      mockTransport.listEmployees({ divisionId: '1' }, MD_TEST_AUTH_CONTEXT),
      undefined,
      2
    );
    expect(page1.items.length).toBeLessThanOrEqual(2);
    expect(page1.items.length).toBeGreaterThan(0);
  });

  it('2. Computes employee workload KPI summary via server summary endpoint excluding Cancelled', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const before = await taskRepository.getTaskSummary({ assignedToId: 'emp_101' });

    const created = await taskRepository.createTask({
      title: 'Sprint 3C Employee KPI Exclusion',
      description: 'Verify Cancelled excluded from employee open KPI',
      priority: 'Normal',
      dueAtUtc: '2026-12-25T18:00:00Z',
      workflowTemplateCode: 'general',
      recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
    });

    await taskRepository.executeTaskAction(
      created.id,
      { code: 'cancel', reason: 'Not needed' },
      created.rowVersion
    );

    const after = await taskRepository.getTaskSummary({ assignedToId: 'emp_101' });
    expect(after.total).toBe(before.total + 1);
    expect(after.open).toBe(before.open);
  });
});
