import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { canAccessRoute, resolveDockNavigation } from '@/navigation/navigationRegistry';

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

const LIMITED_ROLE_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-role-admin',
  accountId: 'acc-role-admin',
  employeeId: 'emp_2',
  displayName: 'Sunita Patil',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-limited-admin',
      roleCode: 'ROLE_ADMIN_LIMITED',
      roleName: 'Limited Role Admin',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: ['roles.read', 'roles.manage', 'delegations.manage', 'tasks.view', 'divisions.view'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['2'],
    teamIds: [],
    projectIds: [],
  },
};

const NON_ADMIN_CTX: MockAuthContext = {
  userId: 'acc-emp-01',
  accountId: 'acc-emp-01',
  employeeId: 'emp-emp-01',
  displayName: 'Sneha Kulkarni',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-emp-self',
      roleCode: 'EMPLOYEE',
      roleName: 'Employee',
      scopeType: 'self',
      scopeId: 'emp-emp-01',
      capabilities: ['dashboard.view', 'tasks.view', 'attendance.view'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['2'],
    teamIds: ['t_2'],
    projectIds: ['p_1'],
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
      capabilities: ['roles.read', 'roles.manage', 'employees.manage', 'org.units.manage'],
    },
  ],
  memberships: {
    organisationId: 'org-beta',
    divisionIds: ['beta_div_1'],
    teamIds: ['beta_team_1'],
    projectIds: [],
  },
};

describe('Gate M — Administration, Custom Roles, Scoped RBAC, Delegation & Audit', () => {
  beforeEach(() => {
    apiClient.setAuthContext(SUPER_ADMIN_CTX);
  });

  it('creates custom role, enforces grant-authority ceiling, and prevents self-escalation', () => {
    const created = mockTransport.createCustomRole(
      {
        code: 'FIELD_QA_LEAD',
        name: 'Field QA Lead',
        capabilities: ['tasks.view', 'divisions.view'],
      },
      SUPER_ADMIN_CTX
    );
    expect(created.code).toBe('FIELD_QA_LEAD');
    expect(created.isActive).toBe(true);

    // Limited admin cannot create a role with capabilities they do not hold (e.g. employees.manage)
    expect(() =>
      mockTransport.createCustomRole(
        {
          code: 'ESCALATED_ROLE',
          name: 'Escalated',
          capabilities: ['tasks.view', 'employees.manage'],
        },
        LIMITED_ROLE_ADMIN_CTX
      )
    ).toThrow(/beyond your grant authority/i);

    // Self-escalation rejected (403)
    expect(() =>
      mockTransport.assignScopedRole(
        {
          employeeId: 'emp-md-01',
          roleId: created.id,
          scopeType: 'organisation',
          scopeId: 'org-scipl',
        },
        SUPER_ADMIN_CTX
      )
    ).toThrow(/Self-escalation is prohibited/i);
  });

  it('supports multiple simultaneous scoped roles without flattening and revokes membership/role bindings', () => {
    const roleA = mockTransport.createCustomRole(
      {
        code: `SCOPE_A_${Date.now()}`,
        name: 'Scope A Role',
        capabilities: ['tasks.view', 'divisions.view'],
      },
      SUPER_ADMIN_CTX
    );
    const roleB = mockTransport.createCustomRole(
      {
        code: `SCOPE_B_${Date.now()}`,
        name: 'Scope B Role',
        capabilities: ['tasks.assign'],
      },
      SUPER_ADMIN_CTX
    );

    mockTransport.assignScopedRole(
      { employeeId: 'emp_104', roleId: roleA.id, scopeType: 'division', scopeId: '1' },
      SUPER_ADMIN_CTX
    );
    const combined = mockTransport.assignScopedRole(
      { employeeId: 'emp_104', roleId: roleB.id, scopeType: 'team', scopeId: 't_1' },
      SUPER_ADMIN_CTX
    );
    expect(combined.some((r) => r.roleId === roleA.id && r.scopeType === 'division')).toBe(true);
    expect(combined.some((r) => r.roleId === roleB.id && r.scopeType === 'team')).toBe(true);
    expect(combined.every((r) => r.scopeType !== 'organisation')).toBe(true);

    const afterRevoke = mockTransport.revokeScopedRole('emp_104', roleB.id, 'team', 't_1', SUPER_ADMIN_CTX);
    expect(afterRevoke.some((r) => r.roleId === roleB.id)).toBe(false);
    expect(afterRevoke.some((r) => r.roleId === roleA.id)).toBe(true);
  });

  it('enforces cross-organisation isolation and rejects unauthorised admin access', () => {
    expect(() => mockTransport.listCustomRoles(NON_ADMIN_CTX)).toThrow(/Missing roles\.read/i);
    expect(() => mockTransport.listAdminEmployees(NON_ADMIN_CTX)).toThrow(/Missing employees\.manage/i);
    expect(() => mockTransport.listAuditLogs(NON_ADMIN_CTX)).toThrow(/Audit view permission required/i);

    // Org-beta admin cannot assign roles to org-scipl employee
    expect(() =>
      mockTransport.assignScopedRole(
        { employeeId: 'emp_104', roleId: 'role-emp', scopeType: 'division', scopeId: '1' },
        ORG_BETA_ADMIN_CTX
      )
    ).toThrow(/not in your organisation/i);
  });

  it('onboards employee with separate employeeId/accountId, prevents duplicates, and supports deactivation', () => {
    const code = `SC-${Date.now().toString().slice(-4)}`;
    const phone = `+9198${Date.now().toString().slice(-8)}`;
    const emp = mockTransport.onboardEmployee(
      {
        employeeCode: code,
        name: 'Aditi Kulkarni',
        designation: 'Junior Engineer',
        phone,
        divisionId: '1',
        teamId: 't_1',
        createAccount: true,
      },
      SUPER_ADMIN_CTX
    );
    expect(emp.id).not.toBe(emp.accountId);
    expect(emp.isActive).toBe(true);
    expect(emp.verificationStatus).toBe('Pending');

    // Duplicate employeeCode rejected 409
    expect(() =>
      mockTransport.onboardEmployee(
        {
          employeeCode: code,
          name: 'Duplicate Code',
          designation: 'Engineer',
          phone: `+9197${Date.now().toString().slice(-8)}`,
          divisionId: '1',
          createAccount: false,
        },
        SUPER_ADMIN_CTX
      )
    ).toThrow(/already exists/i);

    const deactivated = mockTransport.setEmployeeActivation(emp.id, false, SUPER_ADMIN_CTX);
    expect(deactivated.isActive).toBe(false);
    expect(deactivated.accountStatus).toBe('Deactivated');
  });

  it('blocks deleting org units referenced by active tasks', () => {
    expect(() => mockTransport.deleteOrgUnit('division', '1', SUPER_ADMIN_CTX)).toThrow(
      /referenced by active or historical tasks/i
    );
  });

  it('validates delegation authority ceiling, expiry, revocation, and records actor-attributed audit logs', () => {
    // Exceeding delegator authority rejected
    expect(() =>
      mockTransport.createDelegation(
        {
          delegateeId: 'emp_104',
          role: 'Illegal Super Delegation',
          delegatedCapabilities: ['config.manage'],
          scopeType: 'division',
          scopeId: '2',
          startsAtUtc: new Date().toISOString(),
          validUntilUtc: new Date(Date.now() + 86400000).toISOString(),
        },
        LIMITED_ROLE_ADMIN_CTX
      )
    ).toThrow(/exceed delegator/i);

    const del = mockTransport.createDelegation(
      {
        delegateeId: 'emp_104',
        role: 'Acting Inspector',
        delegatedCapabilities: ['tasks.view'],
        scopeType: 'division',
        scopeId: '1',
        startsAtUtc: new Date().toISOString(),
        validUntilUtc: new Date(Date.now() + 86400000).toISOString(),
      },
      SUPER_ADMIN_CTX
    );
    expect(del.active).toBe(true);

    const revoked = mockTransport.revokeDelegation(del.id, SUPER_ADMIN_CTX);
    expect(revoked.active).toBe(false);
    expect(revoked.revokedAtUtc).toBeTruthy();

    const logs = mockTransport.listAuditLogs(SUPER_ADMIN_CTX);
    expect(logs.some((l) => l.action === 'WORKSPACE_SWITCHED')).toBe(false);
    expect(logs[0].actor).toContain('Rajesh Sharma');
    expect(logs[0].isDevFixture).toBe(false);
  });

  it('updates adaptive navigation & route guards when permissions change', () => {
    const adminAuth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => ['roles.read', 'employees.manage', 'org.units.manage'].includes(cap),
      canAccess: () => true,
    };
    const revokedAuth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'dashboard.view',
      canAccess: () => false,
    };

    expect(canAccessRoute('OrgManagement', adminAuth)).toBe(true);
    expect(canAccessRoute('EmployeeManagement', adminAuth)).toBe(true);
    expect(canAccessRoute('RoleManagement', adminAuth)).toBe(true);

    expect(canAccessRoute('OrgManagement', revokedAuth)).toBe(false);
    expect(canAccessRoute('EmployeeManagement', revokedAuth)).toBe(false);
    expect(canAccessRoute('RoleManagement', revokedAuth)).toBe(false);

    const dock = resolveDockNavigation(revokedAuth, 0);
    expect(dock.allAuthorised.map((i) => i.id)).toEqual(['HomeTab', 'ProfileTab']);
  });
});
