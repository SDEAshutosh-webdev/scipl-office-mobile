import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import { appConfig } from '@/core/config';

export function createDevMockLoginResult(phone: string): {
  credentials: { accessToken: string; refreshToken: string; source: 'real' };
  profile: UnifiedUserProfile;
} {
  if (!__DEV__ || !appConfig.enableDevMockLogin) {
    throw new Error('Development mock login is disabled.');
  }
  const expectedPhone = appConfig.devMockLoginPhone;
  if (phone.trim() !== expectedPhone) {
    throw new Error('Unsupported development mock phone number.');
  }

  return {
    credentials: {
      accessToken: `dev_local_access_token_${expectedPhone}`,
      refreshToken: `dev_local_refresh_token_${expectedPhone}`,
      source: 'real',
    },
    profile: {
      accountId: `acc-dev-${expectedPhone}`,
      employeeId: `emp-dev-${expectedPhone}`,
      organisationId: 'org-dev-01',
      displayName: 'Dev Test User',
      designation: 'Managing Director (Dev)',
      phone: expectedPhone,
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
