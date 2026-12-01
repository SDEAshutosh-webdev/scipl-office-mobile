import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';

describe('Gate B — Global Scoped Employee Search & Workload', () => {
  it('searches by name, initials, and employeeCode', () => {
    const byInitials = mockTransport.listEmployees({ query: 'mg' });
    expect(byInitials.some((e) => e.id === 'emp_101')).toBe(true);

    const byCode = mockTransport.listEmployees({ query: 'SC-101' });
    expect(byCode).toHaveLength(1);
    expect(byCode[0].name).toBe('Mahesh Gaikwad');
    expect(typeof byCode[0].openTasksCount).toBe('number');
    expect(typeof byCode[0].closedTasksCount).toBe('number');
  });

  it('enforces scoped access when authContext is limited to division 1', () => {
    const scopedCtx: MockAuthContext = {
      userId: 'acc_div1',
      employeeId: 'emp_101',
      organisationId: 'org_scipl',
      roleAssignments: [
        {
          roleId: 'role_div',
          roleCode: 'DIV_LEAD',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['employees.read'],
        },
      ],
      memberships: {
        organisationId: 'org_scipl',
        divisionIds: ['1'],
        teamIds: [],
        projectIds: [],
      },
    };

    const results = mockTransport.listEmployees({}, scopedCtx);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((e) => e.divisionId === '1' || e.id === 'emp_101')).toBe(true);
  });

  it('supports cursor pagination for large employee directories', () => {
    const all = mockTransport.listEmployees();
    const page1 = mockTransport.paginate(all, undefined, 3);
    expect(page1.items).toHaveLength(3);
    expect(page1.nextCursor).toBe('3');

    const page2 = mockTransport.paginate(all, page1.nextCursor ?? undefined, 3);
    expect(page2.items.length).toBeGreaterThan(0);
    expect(page2.items[0].id).not.toBe(page1.items[0].id);
  });
});
