import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { adminRepository } from '@/features/administration/repositories/admin.repository';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { resolveDockNavigation } from '@/navigation/navigationRegistry';
import { useSessionStore } from '@/engines/session/session.service';
import { queryClient } from '@/core/query/client';

const SUPER_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-md-01',
  accountId: 'acc-md-01',
  employeeId: 'emp-md-01',
  displayName: 'Rajesh Sharma (MD)',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-md',
      roleCode: 'MD',
      roleName: 'Managing Director',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: [
        'dashboard.view',
        'tasks.view',
        'tasks.assign',
        'divisions.view',
        'employees.view',
        'employees.manage',
        'memberships.manage',
        'org.units.manage',
        'roles.read',
        'roles.manage',
        'delegations.read',
        'delegations.manage',
        'audit.view',
        'config.manage',
      ],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1', '2', '3', '4'],
    teamIds: ['t_1', 't_2', 't_3', 't_4'],
    projectIds: ['p_1', 'p_2'],
  },
};

const DIV1_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-div1-admin',
  accountId: 'acc-div1-admin',
  employeeId: 'emp_10',
  displayName: 'Vikas Jadhav',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-div1-admin',
      roleCode: 'DIV1_ADMIN',
      roleName: 'Division 1 Admin',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['roles.read', 'roles.manage', 'tasks.view', 'divisions.view'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: ['p_2'],
  },
};

describe('Final Closure Patch — Gates A-F Regression & Integration', () => {
  beforeEach(() => {
    (appConfig as { useMockApi: boolean }).useMockApi = true;
    mockTransport.resetClockProvider();
    apiClient.setAuthContext(SUPER_ADMIN_CTX);
  });

  afterEach(() => {
    mockTransport.resetClockProvider();
  });

  it('1. Previously authenticated employee loses a role and cannot use the revoked capability even with stale client authContext', async () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919822${unique}`;
    const assignerRole = await adminRepository.createCustomRole({
      code: `ASSIGNER_${unique}`,
      name: 'Task Assigner',
      capabilities: ['dashboard.view', 'tasks.view', 'tasks.assign'],
    });
    const emp = await adminRepository.onboardEmployee({
      employeeCode: `SC-A-${unique}`,
      name: 'Live Authority Test',
      designation: 'Lead',
      phone,
      divisionId: '1',
      teamId: 't_1',
      createAccount: true,
      roleAssignments: [{ roleId: assignerRole.id, scopeType: 'division', scopeId: '1' }],
    });

    const loginRes = await authRepository.verifyOtp(phone, '123456');
    const meBefore = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(meBefore.effectiveCapabilities).toContain('tasks.assign');

    // Simulate client holding previously captured roleAssignments
    const staleClientCtx: MockAuthContext = {
      userId: meBefore.accountId,
      accountId: meBefore.accountId,
      employeeId: meBefore.employeeId,
      displayName: meBefore.displayName,
      organisationId: meBefore.organisationId,
      roleAssignments: meBefore.roleAssignments,
      memberships: meBefore.memberships,
    };

    // Super admin revokes the role
    apiClient.setAuthContext(SUPER_ADMIN_CTX);
    await adminRepository.revokeScopedRole({
      employeeId: emp.id,
      roleId: assignerRole.id,
      scopeType: 'division',
      scopeId: '1',
    });

    // Protected operation with stale client authContext MUST fail 403
    apiClient.setAuthContext(staleClientCtx);
    await expect(
      taskRepository.createTask({
        title: 'Should fail after revocation',
        description: 'Revoked role check',
        priority: 'Normal',
        dueAtUtc: '2026-12-25T10:00:00Z',
        workflowTemplateCode: 'general',
        recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it('2. Division-scoped administrator cannot revoke or inspect unrelated division assignments', async () => {
    apiClient.setAuthContext(DIV1_ADMIN_CTX);

    // emp_102 belongs to division '2' -> inspection rejected 403
    await expect(adminRepository.getEmployeePermissions('emp_102')).rejects.toMatchObject({
      status: 403,
    });

    // Division 1 admin cannot revoke a division '2' role assignment
    await expect(
      adminRepository.revokeScopedRole({
        employeeId: 'emp_102',
        roleId: 'role-qa-102',
        scopeType: 'division',
        scopeId: '2',
      })
    ).rejects.toMatchObject({ status: 403 });
  });

  it('3. Role reactivation cannot restore authority outside the actor permitted grant scope', async () => {
    const unique = Date.now().toString().slice(-6);
    const role = await adminRepository.createCustomRole({
      code: `REACT_${unique}`,
      name: 'Reactivation Scope Test',
      capabilities: ['tasks.view', 'divisions.view'],
    });
    // Assign at division '2'
    await adminRepository.assignScopedRole({
      employeeId: 'emp_102',
      roleId: role.id,
      scopeType: 'division',
      scopeId: '2',
    });
    await adminRepository.toggleCustomRoleStatus(role.id, false);

    // Division 1 admin holds roles.manage in division '1', NOT division '2' -> reactivation rejected 403
    apiClient.setAuthContext(DIV1_ADMIN_CTX);
    await expect(adminRepository.toggleCustomRoleStatus(role.id, true)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('4 & 5. Future delegation becomes effective at start time and expires while authenticated', async () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919833${unique}`;
    const baseRole = await adminRepository.createCustomRole({
      code: `BASE_${unique}`,
      name: 'Base Role',
      capabilities: ['dashboard.view', 'tasks.view'],
    });
    const emp = await adminRepository.onboardEmployee({
      employeeCode: `SC-D-${unique}`,
      name: 'Delegation Lifecycle User',
      designation: 'Engineer',
      phone,
      divisionId: '1',
      createAccount: true,
      roleAssignments: [{ roleId: baseRole.id, scopeType: 'division', scopeId: '1' }],
    });

    const t0 = Date.now();
    mockTransport.setClockProvider(() => t0);

    await adminRepository.createDelegation({
      delegateeId: emp.id,
      role: 'Acting Division Lead',
      delegatedCapabilities: ['divisions.view'],
      scopeType: 'division',
      scopeId: '1',
      startsAtUtc: new Date(t0 + 60_000).toISOString(),
      validUntilUtc: new Date(t0 + 180_000).toISOString(),
    });

    const loginRes = await authRepository.verifyOtp(phone, '123456');

    // Before start time: not yet effective
    let me = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(me.effectiveCapabilities).not.toContain('divisions.view');

    // At start time + 10s: automatically effective
    mockTransport.setClockProvider(() => t0 + 70_000);
    me = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(me.effectiveCapabilities).toContain('divisions.view');

    // After end time: expired while authenticated
    mockTransport.setClockProvider(() => t0 + 200_000);
    me = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(me.effectiveCapabilities).not.toContain('divisions.view');
  });

  it('6. Employee without an account cannot authenticate via OTP verify even if employee & phone exist', async () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919844${unique}`;
    const emp = await adminRepository.onboardEmployee({
      employeeCode: `SC-NA-${unique}`,
      name: 'No Account Staff',
      designation: 'Technician',
      phone,
      divisionId: '1',
      createAccount: false,
    });
    expect(emp.accountStatus).toBe('None');

    await expect(authRepository.verifyOtp(phone, '123456')).rejects.toMatchObject({
      status: 401,
    });
  });

  it('7. Newly onboarded account with underscored accountId survives valid mock cold-start restoration', async () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919855${unique}`;
    const role = await adminRepository.createCustomRole({
      code: `COLD_${unique}`,
      name: 'Cold Start Role',
      capabilities: ['dashboard.view', 'tasks.view'],
    });
    const emp = await adminRepository.onboardEmployee({
      employeeCode: `SC-CS-${unique}`,
      name: 'Cold Start User',
      designation: 'Engineer',
      phone,
      divisionId: '1',
      createAccount: true,
      roleAssignments: [{ roleId: role.id, scopeType: 'division', scopeId: '1' }],
    });
    expect(emp.accountId).toContain('_');

    const loginRes = await authRepository.verifyOtp(phone, '123456');
    // Clear in-memory issued token registry to simulate process restart / cold-start restore
    (apiClient as unknown as { mockIssuedTokens: Map<string, unknown> }).mockIssuedTokens.clear();
    apiClient.setToken(loginRes.accessToken);

    const restored = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(restored.accountId).toBe(emp.accountId);
    expect(restored.employeeId).toBe(emp.id);
    expect(restored.effectiveCapabilities).toContain('tasks.view');
  });

  it('8. Employee with multiple memberships receives all authorised memberships in GET /me', async () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919866${unique}`;
    const role = await adminRepository.createCustomRole({
      code: `MULTI_${unique}`,
      name: 'Multi Membership Role',
      capabilities: ['dashboard.view', 'tasks.view', 'divisions.view'],
    });
    const emp = await adminRepository.onboardEmployee({
      employeeCode: `SC-MM-${unique}`,
      name: 'Multi Membership Staff',
      designation: 'Coordinator',
      phone,
      divisionId: '1',
      divisionIds: ['1', '2'],
      teamIds: ['t_1', 't_2'],
      projectIds: ['p_2', 'p_1'],
      createAccount: true,
      roleAssignments: [
        { roleId: role.id, scopeType: 'division', scopeId: '1' },
        { roleId: role.id, scopeType: 'division', scopeId: '2' },
      ],
    });

    const loginRes = await authRepository.verifyOtp(phone, '123456');
    const me = await authRepository.fetchProfileWithToken(loginRes.accessToken);
    expect(me.memberships.divisionIds).toEqual(['1', '2']);
    expect(me.memberships.teamIds).toEqual(['t_1', 't_2']);
    expect(me.memberships.projectIds).toEqual(['p_2', 'p_1']);
    expect(emp.divisionIds).toEqual(['1', '2']);
  });

  it('9 & 10. Permission changes increment permissionGeneration, update adaptive dock, and fence stale callbacks', async () => {
    const profile1 = mockTransport.getLiveProfileForAccount('acc-md-01');
    await useSessionStore.getState().activateSession(
      {
        accessToken: 'tok_1',
        refreshToken: 'ref_1',
      },
      profile1
    );
    const gen1 = useSessionStore.getState().permissionGeneration;
    const clearSpy = jest.spyOn(queryClient, 'removeQueries');

    // Revoke tasks.view in a replaced profile -> permissionGeneration increments and dock drops TasksTab
    const reducedProfile = {
      ...profile1,
      effectiveCapabilities: ['dashboard.view'],
      roleAssignments: [
        {
          roleId: 'role-min',
          roleCode: 'MIN',
          roleName: 'Minimal',
          scopeType: 'organisation' as const,
          scopeId: 'org-scipl',
          capabilities: ['dashboard.view'],
        },
      ],
    };
    await useSessionStore.getState().replaceProfile(reducedProfile);
    const gen2 = useSessionStore.getState().permissionGeneration;
    expect(gen2).toBeGreaterThan(gen1);
    expect(clearSpy).toHaveBeenCalled();

    const dock = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: 'org-scipl',
        canSee: (cap) => useSessionStore.getState().canSee(cap),
        canAccess: () => false,
      },
      0
    );
    expect(dock.allAuthorised.some((i) => i.id === 'TasksTab')).toBe(false);
    clearSpy.mockRestore();
  });
});
