import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import { appConfig } from '@/core/config';
import { ALL_SYSTEM_CAPABILITIES } from '@/features/administration/repositories/admin.repository';

const EXTRA_WORKFLOW_AND_NAV_CAPABILITIES: readonly string[] = [
  'tasks.read',
  'tasks.read.self',
  'tasks.progress',
  'tasks.review',
  'tasks.qa',
  'tasks.qc',
  'tasks.verify',
  'tasks.hold',
  'tasks.extend',
  'tasks.reassign',
  'tasks.cancel',
  'tasks.remind',
  'tasks.schedule',
  'tasks.comment',
  'tasks.attach',
  'notifications.view',
  'alerts.view',
  'analytics.compare',
  'analytics.trends',
  'delegations.read',
  'ai.insights.view',
];

const DEV_MD_CAPABILITIES: string[] = Array.from(
  new Set([
    ...ALL_SYSTEM_CAPABILITIES.map((item) => item.key),
    ...EXTRA_WORKFLOW_AND_NAV_CAPABILITIES,
  ])
);

export function createDevMockLoginResult(phone: string): {
  credentials: { accessToken: string; refreshToken: string; source: 'dev_mock' };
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
      accessToken: '',
      refreshToken: '',
      source: 'dev_mock',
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
          capabilities: [...DEV_MD_CAPABILITIES],
        },
      ],
      memberships: {
        organisationId: 'org-dev-01',
        divisionIds: ['div-dev-1'],
        teamIds: ['team-dev-1'],
        projectIds: ['proj-dev-1'],
      },
      effectiveCapabilities: [...DEV_MD_CAPABILITIES],
    },
  };
}
