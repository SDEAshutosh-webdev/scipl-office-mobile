import { useSessionStore } from '@/engines/session/session.service';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { appConfig } from '@/core/config';
import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

export async function activateTestSession(
  overrides?: Partial<UnifiedUserProfile>,
  tokens?: { accessToken?: string; refreshToken?: string }
): Promise<UnifiedUserProfile> {
  const base = MOCK_PROFILES['acc-md-01'];
  const profile: UnifiedUserProfile = {
    ...base,
    ...overrides,
    memberships: {
      ...base.memberships,
      ...(overrides?.memberships ?? {}),
      organisationId: overrides?.organisationId ?? base.organisationId,
    },
  };
  const isMock = appConfig.useMockApi;
  const now = Date.now();
  const defaultMockToken = `mock_jwt_token_${profile.accountId}_${now}_exp_${now + 3600_000}_test`;
  await useSessionStore.getState().activateSession(
    {
      accessToken: tokens?.accessToken ?? (isMock ? defaultMockToken : 'real_jwt_test'),
      refreshToken: tokens?.refreshToken ?? (isMock ? 'mock_refresh_test' : 'real_refresh_test'),
      source: isMock ? 'mock' : 'real',
    },
    profile
  );
  return profile;
}
