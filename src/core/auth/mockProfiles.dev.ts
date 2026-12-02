import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

export const MOCK_PROFILES: Record<string, UnifiedUserProfile> = {
  'acc-md-01': {
    accountId: 'acc-md-01',
    employeeId: 'emp-md-01',
    organisationId: 'org-scipl',
    displayName: 'Rajesh Sharma (MD)',
    designation: 'Managing Director',
    phone: '+919820000001',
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
          'tasks.assign.bulk',
          'tasks.approve',
          'tasks.close',
          'tasks.reopen',
          'divisions.view',
          'divisions.manage',
          'projects.view',
          'projects.manage',
          'teams.view',
          'teams.manage',
          'employees.view',
          'employees.manage',
          'org.units.manage',
          'memberships.manage',
          'attendance.view',
          'roles.read',
          'roles.manage',
          'delegations.read',
          'delegations.manage',
          'audit.view',
          'config.manage',
          'admin.view',
          'admin.manage',
        ],
      },
    ],
    memberships: {
      organisationId: 'org-scipl',
      divisionIds: ['div-a', 'div-b'],
      teamIds: ['team-1', 'team-2'],
      projectIds: ['proj-a', 'proj-b'],
    },
    effectiveCapabilities: [
      'dashboard.view',
      'tasks.view',
      'tasks.assign',
      'tasks.assign.bulk',
      'tasks.approve',
      'tasks.close',
      'tasks.reopen',
      'divisions.view',
      'divisions.manage',
      'projects.view',
      'projects.manage',
      'teams.view',
      'teams.manage',
      'employees.view',
      'employees.manage',
      'org.units.manage',
      'memberships.manage',
      'attendance.view',
      'roles.read',
      'roles.manage',
      'delegations.read',
      'delegations.manage',
      'audit.view',
      'config.manage',
      'admin.view',
      'admin.manage',
    ],
    permissionVersion: 'v1-md',
  },
  'acc-dm-01': {
    accountId: 'acc-dm-01',
    employeeId: 'emp-dm-01',
    organisationId: 'org-scipl',
    displayName: 'Anita Deshmukh',
    designation: 'Division Manager',
    phone: '+919820000002',
    roleAssignments: [
      {
        roleId: 'role-dm-div-a',
        roleCode: 'DIVISION_MANAGER',
        roleName: 'Division Manager',
        scopeType: 'division',
        scopeId: 'div-a',
        capabilities: [
          'dashboard.view',
          'tasks.view',
          'tasks.assign',
          'tasks.approve',
          'divisions.view',
          'divisions.manage',
          'employees.view',
          'attendance.view',
        ],
      },
      {
        roleId: 'role-member-proj-b',
        roleCode: 'PROJECT_MEMBER',
        roleName: 'Project Member',
        scopeType: 'project',
        scopeId: 'proj-b',
        capabilities: ['tasks.view', 'projects.view'],
      },
    ],
    memberships: {
      organisationId: 'org-scipl',
      divisionIds: ['div-a'],
      teamIds: ['team-1'],
      projectIds: ['proj-b'],
    },
    effectiveCapabilities: [
      'dashboard.view',
      'tasks.view',
      'tasks.assign',
      'tasks.approve',
      'divisions.view',
      'divisions.manage',
      'projects.view',
      'employees.view',
      'attendance.view',
    ],
    permissionVersion: 'v1-dm',
  },
  'acc-pl-01': {
    accountId: 'acc-pl-01',
    employeeId: 'emp-pl-01',
    organisationId: 'org-scipl',
    displayName: 'Vikram Joshi',
    designation: 'Project Lead',
    phone: '+919820000003',
    roleAssignments: [
      {
        roleId: 'role-pl-proj-a',
        roleCode: 'PROJECT_LEAD',
        roleName: 'Project Lead',
        scopeType: 'project',
        scopeId: 'proj-a',
        capabilities: ['dashboard.view', 'tasks.view', 'tasks.assign', 'projects.view', 'projects.manage'],
      },
    ],
    memberships: {
      organisationId: 'org-scipl',
      divisionIds: ['div-a'],
      teamIds: ['team-1'],
      projectIds: ['proj-a'],
    },
    effectiveCapabilities: ['dashboard.view', 'tasks.view', 'tasks.assign', 'projects.view', 'projects.manage'],
    permissionVersion: 'v1-pl',
  },
  'acc-emp-01': {
    accountId: 'acc-emp-01',
    employeeId: 'emp-emp-01',
    organisationId: 'org-scipl',
    displayName: 'Sneha Kulkarni',
    designation: 'Structural Engineer',
    phone: '+919820000004',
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
      divisionIds: ['div-b'],
      teamIds: ['team-2'],
      projectIds: ['proj-b'],
    },
    effectiveCapabilities: ['dashboard.view', 'tasks.view', 'attendance.view'],
    permissionVersion: 'v1-emp',
  },
  'acc-multi-01': {
    accountId: 'acc-multi-01',
    employeeId: 'emp-multi-01',
    organisationId: 'org-scipl',
    displayName: 'Prashant Patil',
    designation: 'Senior Coordinator',
    phone: '+919820000005',
    roleAssignments: [
      {
        roleId: 'role-custom-qa',
        roleCode: 'QUALITY_AUDITOR',
        roleName: 'Quality Auditor (Custom)',
        scopeType: 'division',
        scopeId: 'div-b',
        capabilities: ['dashboard.view', 'tasks.view', 'tasks.approve', 'divisions.view'],
      },
      {
        roleId: 'role-team-lead-1',
        roleCode: 'TEAM_LEAD',
        roleName: 'Team Lead',
        scopeType: 'team',
        scopeId: 'team-1',
        capabilities: ['tasks.view', 'tasks.assign', 'teams.view', 'teams.manage'],
      },
    ],
    memberships: {
      organisationId: 'org-scipl',
      divisionIds: ['div-b'],
      teamIds: ['team-1'],
      projectIds: ['proj-a'],
    },
    effectiveCapabilities: [
      'dashboard.view',
      'tasks.view',
      'tasks.approve',
      'tasks.assign',
      'divisions.view',
      'teams.view',
      'teams.manage',
    ],
    permissionVersion: 'v1-multi',
  },
  'acc-restricted-01': {
    accountId: 'acc-restricted-01',
    employeeId: 'emp-restricted-01',
    organisationId: 'org-scipl',
    displayName: 'Restricted User',
    designation: 'Trainee',
    phone: '+919820000006',
    roleAssignments: [],
    memberships: {
      organisationId: 'org-scipl',
      divisionIds: [],
      teamIds: [],
      projectIds: [],
    },
    effectiveCapabilities: [],
    permissionVersion: 'v1-restricted',
  },
};

export function getMockProfileForIdentity(accountIdOrPhone?: string | null): UnifiedUserProfile | null {
  if (!__DEV__) {
    throw new Error('Mock profiles are not available in release builds');
  }
  if (!accountIdOrPhone) {
    return null;
  }
  const trimmed = accountIdOrPhone.trim();
  if (!trimmed) {
    return null;
  }
  if (MOCK_PROFILES[trimmed]) {
    return MOCK_PROFILES[trimmed];
  }
  const byEmployeeId = Object.values(MOCK_PROFILES).find((p) => p.employeeId === trimmed);
  if (byEmployeeId) {
    return byEmployeeId;
  }
  const cleanDigits = trimmed.replace(/\D/g, '');
  const byPhone = Object.values(MOCK_PROFILES).find((p) => {
    if (!p.phone) return false;
    if (p.phone === trimmed) return true;
    const pDigits = p.phone.replace(/\D/g, '');
    return cleanDigits.length >= 10 && pDigits.length >= 10 && pDigits.slice(-10) === cleanDigits.slice(-10);
  });
  return byPhone ?? null;
}
