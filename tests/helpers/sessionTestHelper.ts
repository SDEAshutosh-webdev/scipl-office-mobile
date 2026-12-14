import { useSessionStore } from '@/engines/session/session.service';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

const BASE_TEST_PROFILE: UnifiedUserProfile = {
  accountId: 'acc-test-01',
  employeeId: 'emp-md-01',
  organisationId: 'org-test-01',
  displayName: 'Test User',
  designation: 'Managing Director',
  phone: '9999999999',
  permissionVersion: 'v1',
  roleAssignments: [
    {
      roleId: 'role-md',
      roleCode: 'MANAGING_DIRECTOR',
      scopeType: 'organisation',
      scopeId: 'org-test-01',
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
        'admin.view',
      ],
    },
  ],
  memberships: {
    organisationId: 'org-test-01',
    divisionIds: ['div-1'],
    teamIds: ['team-1'],
    projectIds: ['proj-1'],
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
    'admin.view',
  ],
};

export async function activateTestSession(
  overrides?: Partial<UnifiedUserProfile>,
  tokens?: { accessToken?: string; refreshToken?: string }
): Promise<UnifiedUserProfile> {
  const profile: UnifiedUserProfile = {
    ...BASE_TEST_PROFILE,
    ...overrides,
    memberships: {
      ...BASE_TEST_PROFILE.memberships,
      ...(overrides?.memberships ?? {}),
      organisationId: overrides?.organisationId ?? BASE_TEST_PROFILE.organisationId,
    },
  };
  await useSessionStore.getState().activateSession(
    {
      accessToken: tokens?.accessToken ?? 'real_jwt_test',
      refreshToken: tokens?.refreshToken ?? 'real_refresh_test',
      source: 'real',
    },
    profile
  );
  await biometricAdapter.enrollBiometricGate();
  useSessionStore.setState({ appLockEnabled: true });
  return profile;
}
