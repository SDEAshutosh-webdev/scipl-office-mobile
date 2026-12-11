import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

export const DEV_MOCK_LOGIN_PHONE = '9999999999';

export function createDevMockLoginResult(phone: string): {
  credentials: { accessToken: string; refreshToken: string; source: 'real' };
  profile: UnifiedUserProfile;
} {
  if (!__DEV__) {
    throw new Error('Development mock login is prohibited in release builds.');
  }
  if (phone.trim() !== DEV_MOCK_LOGIN_PHONE) {
    throw new Error('Unsupported development mock phone number.');
  }

  return {
    credentials: {
      accessToken: 'dev_local_access_token_9999999999',
      refreshToken: 'dev_local_refresh_token_9999999999',
      source: 'real',
    },
    profile: {
      accountId: 'acc-dev-9999999999',
      employeeId: 'emp-dev-9999999999',
      organisationId: 'org-dev-01',
      displayName: 'Dev Test User',
      designation: 'Managing Director (Dev)',
      phone: DEV_MOCK_LOGIN_PHONE,
      permissionVersion: 'v1-dev',
      roleAssignments: [
        {
          roleId: 'role-dev-md',
          roleCode: 'MANAGING_DIRECTOR',
          roleName: 'Managing Director',
          scopeType: 'organisation',
          scopeId: 'org-dev-01',
          capabilities: [
            'dashboard.view',
            'task.view',
            'task.create',
            'task.assign',
            'task.review',
            'task.close',
            'task.reopen',
            'task.hold',
            'task.extend',
            'task.comment',
            'task.attach',
            'division.view',
            'employee.view',
            'attendance.view',
            'analytics.view',
            'admin.view',
          ],
        },
      ],
      memberships: {
        organisationId: 'org-dev-01',
        divisionIds: ['div-dev-1'],
        teamIds: ['team-dev-1'],
        projectIds: ['proj-dev-1'],
      },
      effectiveCapabilities: [
        'dashboard.view',
        'task.view',
        'task.create',
        'task.assign',
        'task.review',
        'task.close',
        'task.reopen',
        'task.hold',
        'task.extend',
        'task.comment',
        'task.attach',
        'division.view',
        'employee.view',
        'attendance.view',
        'analytics.view',
        'admin.view',
      ],
    },
  };
}
