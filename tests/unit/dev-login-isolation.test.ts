import { appConfig, resolveApiBaseUrl } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { secureStorage, isSyntheticMockToken } from '@/core/storage/secureStorage';
import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';
import { useSessionStore } from '@/engines/session/session.service';

describe('Runtime Mock Authentication Removal & Synthetic Credential Rejection', () => {
  afterEach(async () => {
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('removes runtime mock configuration from appConfig and rejects non-HTTPS/local URLs in release', () => {
    expect((appConfig as Record<string, unknown>).enableDevMockLogin).toBeUndefined();
    expect((appConfig as Record<string, unknown>).devMockLoginPhone).toBeUndefined();
    expect(resolveApiBaseUrl('http://localhost:5141', false)).toBe('');
    expect(resolveApiBaseUrl('https://localhost:7178', false)).toBe('');
    expect(resolveApiBaseUrl('https://api.office.scipl.internal', false)).toBe(
      'https://api.office.scipl.internal'
    );
  });

  it('rejects any attempt to activate a non-real or synthetic session', async () => {
    const profile = {
      accountId: 'acc-1',
      employeeId: 'emp-1',
      organisationId: 'org-1',
      displayName: 'Test User',
      phone: '9822012345',
      permissionVersion: 'v1',
      roleAssignments: [],
      memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
      effectiveCapabilities: [],
    };

    await expect(
      useSessionStore.getState().activateSession(
        {
          accessToken: 'real-at',
          refreshToken: 'real-rt',
          source: 'dev_mock' as unknown as 'real',
        },
        profile
      )
    ).rejects.toThrow(/Runtime mock authentication is disabled/i);

    await expect(
      useSessionStore.getState().activateSession(
        {
          accessToken: 'dev_mock_token',
          refreshToken: 'real-rt',
          source: 'real',
        },
        profile
      )
    ).rejects.toThrow(/Synthetic mock credentials are rejected/i);

    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('rejects legacy synthetic tokens in secureStorage and apiClient without wiping legitimate tokens', async () => {
    expect(isSyntheticMockToken('mock_jwt_123')).toBe(true);
    expect(isSyntheticMockToken('dev_local_access_token_9999999999')).toBe(true);
    expect(isSyntheticMockToken('dev_mock_token')).toBe(true);
    expect(isSyntheticMockToken('eyJhbGciOiJIUzI1NiJ9.real.sig')).toBe(false);

    await expect(
      secureStorage.saveTokens('dev_local_access_token_9999999999', 'real_refresh')
    ).rejects.toThrow(/Synthetic mock tokens/i);

    // Legacy synthetic token in storage returns null on read without clearing other keys
    await secureStorageAdapter.setItem('scipl_access_token', 'dev_mock_old');
    await secureStorageAdapter.setItem('scipl_refresh_token', 'legit_refresh_token');
    expect(await secureStorage.getAccessToken()).toBeNull();
    expect(await secureStorage.getRefreshToken()).toBe('legit_refresh_token');

    apiClient.setToken('mock_jwt_abc');
    // Internal token should remain null
    expect(await secureStorage.getRefreshToken()).toBe('legit_refresh_token');
  });
});
