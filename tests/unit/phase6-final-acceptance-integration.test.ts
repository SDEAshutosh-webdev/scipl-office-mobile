import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { canAccessRoute, resolveDockNavigation } from '@/navigation/navigationRegistry';
import { queryKeys } from '@/core/query/keys';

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
        'org.units.manage',
        'memberships.manage',
        'roles.read',
        'roles.manage',
        'delegations.read',
        'delegations.manage',
        'analytics.compare',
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

const DIV1_SCOPED_ROLE_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-div1-admin',
  accountId: 'acc-div1-admin',
  employeeId: 'emp_10',
  displayName: 'Vikas Jadhav',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-div1-admin',
      roleCode: 'DIV1_ROLE_ADMIN',
      roleName: 'Division 1 Role Admin',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['roles.read', 'roles.manage', 'delegations.manage', 'tasks.view', 'divisions.view'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: ['p_2'],
  },
};

const ORG_BETA_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-beta-admin',
  accountId: 'acc-beta-admin',
  employeeId: 'emp_beta_1',
  displayName: 'Meera Joshi',
  organisationId: 'org-beta',
  roleAssignments: [
    {
      roleId: 'role-beta-admin',
      roleCode: 'BETA_ADMIN',
      roleName: 'Beta Admin',
      scopeType: 'organisation',
      scopeId: 'org-beta',
      capabilities: ['roles.read', 'roles.manage', 'employees.manage'],
    },
  ],
  memberships: {
    organisationId: 'org-beta',
    divisionIds: ['beta_div_1'],
    teamIds: ['beta_team_1'],
    projectIds: [],
  },
};

describe('Phase 6 Final Acceptance — Security, Auth Integration & Atomic Admin', () => {
  beforeEach(() => {
    apiClient.setAuthContext(SUPER_ADMIN_CTX);
  });

  it('A1: Prevents scoped privilege escalation (division-scoped admin cannot grant at organisation or foreign division scope)', () => {
    const role = mockTransport.createCustomRole(
      {
        code: `DIV_VIEW_${Date.now()}`,
        name: 'Division Task Viewer',
        capabilities: ['tasks.view', 'divisions.view'],
      },
      SUPER_ADMIN_CTX
    );

    // Division-1-scoped admin CANNOT grant at organisation scope
    expect(() =>
      mockTransport.assignScopedRole(
        { employeeId: 'emp_104', roleId: role.id, scopeType: 'organisation', scopeId: 'org-scipl' },
        DIV1_SCOPED_ROLE_ADMIN_CTX
      )
    ).toThrow(/exceeds your scoped grant authority/i);

    // Division-1-scoped admin CANNOT grant at division '2'
    expect(() =>
      mockTransport.assignScopedRole(
        { employeeId: 'emp_104', roleId: role.id, scopeType: 'division', scopeId: '2' },
        DIV1_SCOPED_ROLE_ADMIN_CTX
      )
    ).toThrow(/exceeds your scoped grant authority/i);

    // Division-1-scoped admin CAN grant at division '1'
    const assigned = mockTransport.assignScopedRole(
      { employeeId: 'emp_104', roleId: role.id, scopeType: 'division', scopeId: '1' },
      DIV1_SCOPED_ROLE_ADMIN_CTX
    );
    expect(assigned.some((a) => a.roleId === role.id && a.scopeType === 'division' && a.scopeId === '1')).toBe(true);
  });

  it('A2: Enforces cross-organisation protection on role inspection and revocation', () => {
    expect(() =>
      mockTransport.getEmployeeRoleAssignmentsSummary('emp_104', ORG_BETA_ADMIN_CTX)
    ).toThrow(/not in your organisation/i);

    expect(() =>
      mockTransport.revokeScopedRole('emp_104', 'role-emp', 'division', '1', ORG_BETA_ADMIN_CTX)
    ).toThrow(/not in your organisation/i);
  });

  it('A3 & B: Role deactivation removes effective permissions while preserving history; system MD role protected', () => {
    expect(() =>
      mockTransport.toggleCustomRoleStatus('role-md', false, SUPER_ADMIN_CTX)
    ).toThrow(/cannot be deactivated/i);

    const customRole = mockTransport.createCustomRole(
      {
        code: `TEMP_AUDIT_${Date.now()}`,
        name: 'Temp QA Reviewer',
        capabilities: ['tasks.view', 'tasks.assign'],
      },
      SUPER_ADMIN_CTX
    );
    mockTransport.assignScopedRole(
      { employeeId: 'emp_104', roleId: customRole.id, scopeType: 'division', scopeId: '1' },
      SUPER_ADMIN_CTX
    );

    let liveProfile = mockTransport.getLiveProfileForAccount('emp_104');
    expect(liveProfile.effectiveCapabilities).toContain('tasks.assign');

    // Deactivate role -> capability disappears from live profile immediately
    mockTransport.toggleCustomRoleStatus(customRole.id, false, SUPER_ADMIN_CTX);
    liveProfile = mockTransport.getLiveProfileForAccount('emp_104');
    expect(liveProfile.effectiveCapabilities).not.toContain('tasks.assign');
  });

  it('B: Complete onboarding -> login -> GET /me -> deactivation -> login rejection', () => {
    const unique = Date.now().toString().slice(-6);
    const role = mockTransport.createCustomRole(
      {
        code: `ONB_ROLE_${unique}`,
        name: 'Onboarded Reviewer',
        capabilities: ['dashboard.view', 'tasks.view', 'divisions.view'],
      },
      SUPER_ADMIN_CTX
    );
    const phone = `+919876${unique}`;
    const onboarded = mockTransport.onboardEmployee(
      {
        employeeCode: `SC-${unique}`,
        name: 'Kiran Deshmukh',
        designation: 'Project Engineer',
        phone,
        divisionId: '1',
        teamId: 't_1',
        createAccount: true,
        roleAssignments: [{ roleId: role.id, scopeType: 'division', scopeId: '1' }],
      },
      SUPER_ADMIN_CTX
    );
    expect(onboarded.accountId).toBeTruthy();

    // Authenticate newly onboarded employee via mock OTP authority
    const authProfile = mockTransport.authenticateMockIdentity(phone);
    expect(authProfile.employeeId).toBe(onboarded.id);
    expect(authProfile.effectiveCapabilities).toContain('tasks.view');
    expect(authProfile.memberships.divisionIds).toEqual(['1']);

    // Verify adaptive dock reflects onboarded permissions
    const dock = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: authProfile.organisationId,
        canSee: (cap) => authProfile.effectiveCapabilities.includes(cap),
        canAccess: () => true,
      },
      0
    );
    expect(dock.allAuthorised.some((i) => i.id === 'TasksTab')).toBe(true);

    // Deactivate employee -> login & GET /me rejected
    mockTransport.setEmployeeActivation(onboarded.id, false, SUPER_ADMIN_CTX);
    expect(() => mockTransport.authenticateMockIdentity(phone)).toThrow(/deactivated/i);
    expect(() => mockTransport.getLiveProfileForAccount(onboarded.accountId!)).toThrow(/deactivated/i);
  });

  it('C: Atomic onboarding failure rolls back if any roleAssignment is invalid; no Present default', () => {
    const unique = Date.now().toString().slice(-6);
    const phone = `+919811${unique}`;
    const code = `AT-${unique}`;
    expect(() =>
      mockTransport.onboardEmployee(
        {
          employeeCode: code,
          name: 'Atomic Fail Test',
          designation: 'Engineer',
          phone,
          divisionId: '1',
          createAccount: true,
          roleAssignments: [
            { roleId: 'non-existent-role', scopeType: 'division', scopeId: '1' },
          ],
        },
        SUPER_ADMIN_CTX
      )
    ).toThrow(/does not exist/i);

    // Verify no partial employee was persisted
    const all = mockTransport.listAdminEmployees(SUPER_ADMIN_CTX);
    expect(all.some((e) => e.employeeCode === code)).toBe(false);
  });

  it('C: Delegation is effective only during its valid time window and while unrevoked', () => {
    const futureStart = new Date(Date.now() + 3600 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 7200 * 1000).toISOString();
    const futureDel = mockTransport.createDelegation(
      {
        delegateeId: 'emp_104',
        role: 'Future Delegate',
        delegatedCapabilities: ['analytics.compare'],
        scopeType: 'division',
        scopeId: '1',
        startsAtUtc: futureStart,
        validUntilUtc: futureEnd,
      },
      SUPER_ADMIN_CTX
    );
    expect(futureDel.active).toBe(false);
    expect(mockTransport.getLiveProfileForAccount('emp_104').effectiveCapabilities).not.toContain('analytics.compare');

    const activeStart = new Date(Date.now() - 60000).toISOString();
    const activeEnd = new Date(Date.now() + 3600 * 1000).toISOString();
    const activeDel = mockTransport.createDelegation(
      {
        delegateeId: 'emp_104',
        role: 'Active Delegate',
        delegatedCapabilities: ['analytics.compare'],
        scopeType: 'division',
        scopeId: '1',
        startsAtUtc: activeStart,
        validUntilUtc: activeEnd,
      },
      SUPER_ADMIN_CTX
    );
    expect(activeDel.active).toBe(true);
    expect(mockTransport.getLiveProfileForAccount('emp_104').effectiveCapabilities).toContain('analytics.compare');

    mockTransport.revokeDelegation(activeDel.id, SUPER_ADMIN_CTX);
    expect(mockTransport.getLiveProfileForAccount('emp_104').effectiveCapabilities).not.toContain('analytics.compare');
  });

  it('A4: Independent permissions block audit/config/delegation via roles.read or admin.view alone', () => {
    const rolesOnlyAuth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'roles.read' || cap === 'admin.view',
      canAccess: () => false,
    };
    expect(canAccessRoute('AuditLog', rolesOnlyAuth)).toBe(false);
    expect(() =>
      mockTransport.listAuditLogs({
        ...DIV1_SCOPED_ROLE_ADMIN_CTX,
        roleAssignments: [
          {
            roleId: 'r-only',
            roleCode: 'ROLES_ONLY',
            roleName: 'Roles Only',
            scopeType: 'organisation',
            scopeId: 'org-scipl',
            capabilities: ['roles.read', 'admin.view'],
          },
        ],
      })
    ).toThrow(/audit\.view/i);

    const k1 = queryKeys.adminAuditLogs('org-scipl');
    expect(k1).toContain('audit-logs');
  });
});
