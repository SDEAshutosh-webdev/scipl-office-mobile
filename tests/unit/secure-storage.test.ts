import * as http from 'http';
import { AddressInfo } from 'net';
import * as Keychain from 'react-native-keychain';
import { apiClient } from '@/core/api/client';
import { appConfig, resolveApiBaseUrl } from '@/core/config';
import { secureStorage } from '@/core/storage/secureStorage';
import { useSessionStore } from '@/engines/session/session.service';
import { NativeSecureStorageAdapter } from '@/native/adapters/secureStorage.adapter';

describe('Phase 4A Native Secure Storage (Keychain / Keystore)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = false;
    jest.restoreAllMocks();
    await secureStorage.clearAll();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  it('persists and retrieves credentials across adapter instances (simulating app restart)', async () => {
    const writer = new NativeSecureStorageAdapter();
    await writer.setItem('scipl_access_token', 'jwt_restart_token_123');
    await writer.setItem('scipl_refresh_token', 'ref_restart_token_456');

    // Simulate cold app restart with a brand-new adapter instance
    const readerAfterRestart = new NativeSecureStorageAdapter();
    expect(await readerAfterRestart.getItem('scipl_access_token')).toBe('jwt_restart_token_123');
    expect(await readerAfterRestart.getItem('scipl_refresh_token')).toBe('ref_restart_token_456');

    await readerAfterRestart.removeItem('scipl_access_token');
    expect(await readerAfterRestart.getItem('scipl_access_token')).toBeNull();
    expect(await readerAfterRestart.getItem('scipl_refresh_token')).toBe('ref_restart_token_456');
  });

  it('does not auto-authenticate from unvalidated cached credentials in real mode, authenticates only after server validation, and wipes on logout', async () => {
    const originalApiBaseUrl = appConfig.apiBaseUrl;
    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/me' && req.headers.authorization === 'Bearer jwt_persisted_101') {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            accountId: 'acc_101',
            employeeId: 'emp_101',
            organisationId: 'org-scipl',
            roleAssignments: [
              {
                roleId: 'role-teamlead',
                roleCode: 'TeamLead',
                scopeType: 'team',
                scopeId: '15',
                capabilities: ['tasks.read', 'tasks.assign'],
              },
            ],
            memberships: {
              organisationId: 'org-scipl',
              divisionIds: [],
              teamIds: ['15'],
              projectIds: [],
            },
            effectiveCapabilities: ['tasks.read'],
            permissionVersion: '1',
          })
        );
        return;
      }
      if (req.url === '/me/workspaces' && req.headers.authorization === 'Bearer jwt_persisted_101') {
        res.statusCode = 200;
        res.end(
          JSON.stringify([
            {
              workspaceId: '2',
              roleCode: 'TeamLead',
              roleLabel: 'Team Lead',
              scopeKind: 'Team',
              scopeId: '15',
              permissionVersion: '1',
              capabilities: ['tasks.read'],
              dashboardWidgets: ['taskKpis'],
            },
          ])
        );
        return;
      }
      res.statusCode = 401;
      res.end(JSON.stringify({ title: 'Unauthorized', status: 401 }));
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    try {
      await useSessionStore.getState().activateSession(
        {
          accessToken: 'jwt_persisted_101',
          refreshToken: 'ref_persisted_101',
          source: 'real',
        },
        {
          accountId: 'acc_101',
          employeeId: 'emp_101',
          organisationId: 'org-scipl',
          displayName: 'Mahesh Gaikwad',
          phone: '+919823011223',
          roleAssignments: [
            {
              roleId: 'role-1',
              roleCode: 'TeamLead',
              roleLabel: 'Team Lead',
              scopeType: 'team',
              scopeId: '15',
              organisationId: 'org-scipl',
              capabilities: ['tasks.read'],
            },
          ],
          memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: ['15'], projectIds: [] },
          effectiveCapabilities: ['tasks.read'],
          permissionVersion: '1',
        }
      );

      // Clear in-memory Zustand state (simulating process restart)
      useSessionStore.setState({
        isAuthenticated: false,
        hasRestoredCredentials: false,
        user: null,
        workspaces: [],
        capabilities: [],
        activeWorkspaceId: '1',
      });

      // 1. Without reachable server validation, restoreSession() must remain fail-closed
      appConfig.apiBaseUrl = 'http://127.0.0.1:1';
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().hasRestoredCredentials).toBe(true);

      // 2. With server validation succeeding, restoreSession() authenticates
      appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
      const restored = await useSessionStore.getState().restoreSession();
      expect(restored).toBe(true);
      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().user?.userId).toBe('emp_101');
      expect(useSessionStore.getState().organisationId).toBe('org-scipl');

      // 3. Sign out must wipe Keychain/Keystore entries completely
      await useSessionStore.getState().signOut();
      expect(await secureStorage.getAccessToken()).toBeNull();
      expect(await secureStorage.getRefreshToken()).toBeNull();
      expect(await secureStorage.getSessionData()).toBeNull();
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
    } finally {
      appConfig.apiBaseUrl = originalApiBaseUrl;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('fails closed on Keychain/Keystore errors without falling back to insecure storage', async () => {
    const adapter = new NativeSecureStorageAdapter();

    jest.spyOn(Keychain, 'setGenericPassword').mockResolvedValueOnce(false);
    await expect(adapter.setItem('scipl_access_token', 'secret')).rejects.toThrow(
      'Secure storage failed to persist key "scipl_access_token".'
    );
    expect(await adapter.getItem('scipl_access_token')).toBeNull();

    jest.spyOn(Keychain, 'getGenericPassword').mockRejectedValueOnce(new Error('Keystore locked'));
    await expect(adapter.getItem('scipl_access_token')).rejects.toThrow('Keystore locked');
  });

  it('isolates accounts cleanly when switching users', async () => {
    await useSessionStore.getState().activateSession(
      {
        accessToken: 'token_A',
        refreshToken: 'refresh_A',
        source: appConfig.useMockApi ? 'mock' : 'real',
      },
      {
        accountId: 'acc_A',
        employeeId: 'emp_A',
        organisationId: 'org-scipl',
        displayName: 'User A',
        phone: '+919000000001',
        roleAssignments: [
          {
            roleId: 'role-1',
            roleCode: 'Employee',
            roleLabel: 'Employee',
            scopeType: 'division',
            scopeId: '1',
            organisationId: 'org-scipl',
            capabilities: ['tasks.read'],
          },
        ],
        memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['tasks.read'],
        permissionVersion: '1',
      }
    );

    await useSessionStore.getState().activateSession(
      {
        accessToken: 'token_B',
        refreshToken: 'refresh_B',
        source: appConfig.useMockApi ? 'mock' : 'real',
      },
      {
        accountId: 'acc_B',
        employeeId: 'emp_B',
        organisationId: 'org-scipl',
        displayName: 'User B',
        phone: '+919000000002',
        roleAssignments: [
          {
            roleId: 'role-1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeType: 'organisation',
            scopeId: 'org-scipl',
            organisationId: 'org-scipl',
            capabilities: ['dashboard.read'],
          },
        ],
        memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['dashboard.read'],
        permissionVersion: '2',
      }
    );

    expect(await secureStorage.getAccessToken()).toBe('token_B');
    const sessionData = await secureStorage.getSessionData();
    expect(sessionData?.accountId).toBe('acc_B');
    expect(sessionData?.employeeId).toBe('emp_B');
  });

  it('does not duplicate tokens in user session payload and fails closed on partial session', async () => {
    await useSessionStore.getState().activateSession(
      {
        accessToken: 'secret_access_1',
        refreshToken: 'secret_refresh_1',
        source: appConfig.useMockApi ? 'mock' : 'real',
      },
      {
        accountId: 'acc_101',
        employeeId: 'emp_101',
        organisationId: 'org-scipl',
        displayName: 'Mahesh Gaikwad',
        phone: '+919823011223',
        roleAssignments: [
          {
            roleId: 'role-1',
            roleCode: 'Employee',
            roleLabel: 'Employee',
            scopeType: 'division',
            scopeId: '1',
            organisationId: 'org-scipl',
            capabilities: ['tasks.read'],
          },
        ],
        memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['tasks.read'],
        permissionVersion: '1',
      }
    );

    const adapter = new NativeSecureStorageAdapter();
    const rawUserSession = await adapter.getItem('scipl_user_session');
    expect(rawUserSession).not.toBeNull();
    expect(rawUserSession).not.toContain('secret_access_1');
    expect(rawUserSession).not.toContain('secret_refresh_1');

    // Simulate missing access token (partial/corrupted storage) -> must fail closed and clear
    await adapter.removeItem('scipl_access_token');
    expect(await useSessionStore.getState().restoreSession()).toBe(false);
    expect(await adapter.getItem('scipl_user_session')).toBeNull();
  });

  it('handles 401 with single-flight refresh rotation and prevents retry loops on revoked refresh', async () => {
    const originalApiBaseUrl = appConfig.apiBaseUrl;
    let refreshCalls = 0;
    let failRefresh = false;

    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/auth/refresh') {
        refreshCalls++;
        if (failRefresh) {
          res.statusCode = 401;
          res.end(JSON.stringify({ title: 'Unauthorized', status: 401, detail: 'Refresh revoked' }));
          return;
        }
        res.statusCode = 200;
        res.end(JSON.stringify({ accessToken: 'rotated_access_2', refreshToken: 'rotated_refresh_2' }));
        return;
      }
      if (req.url === '/protected') {
        if (req.headers.authorization === 'Bearer rotated_access_2') {
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true }));
          return;
        }
        res.statusCode = 401;
        res.end(JSON.stringify({ title: 'Unauthorized', status: 401, detail: 'Token expired' }));
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    try {
      appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
      appConfig.useMockApi = false;

      await useSessionStore.getState().activateSession(
        {
          accessToken: 'expired_access_1',
          refreshToken: 'valid_refresh_1',
          source: 'real',
        },
        {
          accountId: 'acc_1',
          employeeId: 'emp_1',
          organisationId: 'org-scipl',
          displayName: 'Ashok Rao',
          phone: '+919822012345',
          roleAssignments: [
            {
              roleId: 'role-1',
              roleCode: 'MD',
              roleLabel: 'MD',
              scopeType: 'organisation',
              scopeId: 'org-scipl',
              organisationId: 'org-scipl',
              capabilities: ['dashboard.read'],
            },
          ],
          memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
          effectiveCapabilities: ['dashboard.read'],
          permissionVersion: '1',
        }
      );

      // Two concurrent 401 requests must trigger only ONE /auth/refresh call
      const [r1, r2] = await Promise.all([
        apiClient.get<{ ok: boolean }>('/protected'),
        apiClient.get<{ ok: boolean }>('/protected'),
      ]);
      expect(r1.ok).toBe(true);
      expect(r2.ok).toBe(true);
      expect(refreshCalls).toBe(1);
      expect(await secureStorage.getAccessToken()).toBe('rotated_access_2');
      expect(await secureStorage.getRefreshToken()).toBe('rotated_refresh_2');

      // Revoked refresh must sign out cleanly without retry storm
      failRefresh = true;
      apiClient.setToken('expired_again');
      await expect(apiClient.get('/protected')).rejects.toMatchObject({ status: 401 });
      expect(refreshCalls).toBe(2);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(await secureStorage.getAccessToken()).toBeNull();
    } finally {
      appConfig.apiBaseUrl = originalApiBaseUrl;
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('enforces HTTPS apiBaseUrl in release builds', () => {
    expect(resolveApiBaseUrl('http://insecure.scipl.internal/api/v1', false)).toBe(
      'https://api.office.scipl.internal/api/v1'
    );
    expect(resolveApiBaseUrl('https://staging.scipl.internal/api/v1', false)).toBe(
      'https://staging.scipl.internal/api/v1'
    );
    expect(resolveApiBaseUrl('http://127.0.0.1:3000', true)).toBe('http://127.0.0.1:3000');
  });

  it('isolates mock and real namespaces and rejects persisted mock credentials in release/real mode', async () => {
    // 1. Persist a development mock session while useMockApi=true
    appConfig.useMockApi = true;
    await useSessionStore.getState().activateSession(
      {
        accessToken: 'mock_jwt_token_md',
        refreshToken: 'mock_refresh_token_md',
        source: 'mock',
      },
      {
        accountId: 'acc-md-01',
        employeeId: 'emp_1',
        organisationId: 'org-scipl',
        displayName: 'Ashok Rao',
        phone: '+919822012345',
        roleAssignments: [
          {
            roleId: 'role-1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeType: 'organisation',
            scopeId: 'org-scipl',
            organisationId: 'org-scipl',
            capabilities: ['dashboard.read'],
          },
        ],
        memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['dashboard.read'],
        permissionVersion: '1',
      }
    );
    expect(await secureStorage.getAccessToken()).toBe('mock_jwt_token_md');

    // 2. Switch to real/release mode (useMockApi=false) and clear in-memory Zustand state
    appConfig.useMockApi = false;
    useSessionStore.setState({ isAuthenticated: false, user: null, roleAssignments: [], capabilities: [] });

    // Real namespace must not see mock credentials
    expect(await secureStorage.getAccessToken()).toBeNull();
    expect(await secureStorage.getSessionData()).toBeNull();
    expect(await useSessionStore.getState().restoreSession()).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);

    // 3. Even if synthetic mock tokens are passed directly in real mode, activateSession rejects them
    await expect(
      useSessionStore.getState().activateSession(
        {
          accessToken: 'mock_jwt_forged',
          refreshToken: 'mock_refresh_forged',
          source: 'real',
        },
        {
          accountId: 'acc-md-01',
          employeeId: 'emp_1',
          organisationId: 'org-scipl',
          displayName: 'Ashok Rao',
          phone: '+919822012345',
          roleAssignments: [],
          memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
          effectiveCapabilities: [],
          permissionVersion: '1',
        }
      )
    ).rejects.toThrow('Synthetic mock credentials are rejected in real/release mode.');
  });

  it('rolls back partial writes, does not activate API credentials on failure, verifies deletion, and rejects corrupted session data', async () => {
    const setTokenSpy = jest.spyOn(apiClient, 'setToken');

    // 1. Partial write failure on 2nd Keychain write (refreshToken) must roll back accessToken and NOT activate API token
    let writeCount = 0;
    jest.spyOn(Keychain, 'setGenericPassword').mockImplementation(async (_username, _password, opts) => {
      writeCount++;
      if (writeCount === 2) {
        return false;
      }
      return { service: opts?.service || 'default', storage: 'keychain' };
    });

    await expect(
      useSessionStore.getState().activateSession(
        {
          accessToken: 'tok_partial_1',
          refreshToken: 'ref_partial_1',
          source: 'real',
        },
        {
          accountId: 'acc_partial',
          employeeId: 'emp_partial',
          organisationId: 'org-scipl',
          displayName: 'Partial User',
          phone: '+919000000099',
          roleAssignments: [
            {
              roleId: 'role-1',
              roleCode: 'MD',
              roleLabel: 'MD',
              scopeType: 'organisation',
              scopeId: 'org-scipl',
              organisationId: 'org-scipl',
              capabilities: ['dashboard.read'],
            },
          ],
          memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
          effectiveCapabilities: ['dashboard.read'],
          permissionVersion: '1',
        }
      )
    ).rejects.toThrow('Secure storage failed to persist key');

    expect(setTokenSpy).not.toHaveBeenCalledWith('tok_partial_1');
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(await secureStorage.getAccessToken()).toBeNull();

    // 2. Deletion failure verification: if getGenericPassword still returns credential after reset, clear() throws
    jest.restoreAllMocks();
    const adapter = new NativeSecureStorageAdapter();
    await adapter.setItem('scipl_access_token', 'tok_delete_check');
    jest.spyOn(Keychain, 'resetGenericPassword').mockResolvedValueOnce(true);
    jest.spyOn(Keychain, 'getGenericPassword').mockResolvedValueOnce({
      username: 'scipl_access_token',
      password: 'tok_delete_check',
      service: 'com.scipl.office.secure.real.scipl_access_token',
      storage: 'keychain',
    });
    await expect(adapter.removeItem('scipl_access_token')).rejects.toThrow(
      'Secure storage failed to verify deletion'
    );

    // 3. Corrupted session JSON must return null and fail closed
    jest.restoreAllMocks();
    await adapter.setItem('scipl_user_session', '{corrupted-json');
    await adapter.setItem('scipl_workspaces', 'not-an-array');
    expect(await secureStorage.getSessionData()).toBeNull();
  });

  it('keeps native diagnostic harness strictly opt-in and isolated to dedicated test namespaces', async () => {
    const { runDevNativeSecureStorageHarness } = require('@/native/diagnostics/secureStorageHarness.dev');
    const realAdapter = new NativeSecureStorageAdapter('real');
    await realAdapter.setItem('scipl_access_token', 'prod_app_token_untouched');

    const prevFlag = process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC;
    try {
      // Disabled by default (opt-in required)
      delete process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC;
      const setItemSpy = jest.spyOn(NativeSecureStorageAdapter.prototype, 'setItem');
      await runDevNativeSecureStorageHarness();
      expect(setItemSpy).not.toHaveBeenCalled();
      setItemSpy.mockRestore();

      // When opted-in, runs Phase 1 + Phase 2 in dedicated diag namespaces without touching 'real'
      process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC = 'true';
      const logSpy = jest.spyOn(console, 'log').mockImplementation(() => undefined);
      await runDevNativeSecureStorageHarness();
      await runDevNativeSecureStorageHarness();

      const logged = logSpy.mock.calls.map((c) => c.join(' ')).join('\n');
      expect(logged).toContain('writeRead=PASS');
      expect(logged).toContain('namespaceIsolation=PASS');
      expect(logged).toContain('restartPersistence=PASS');
      expect(logged).toContain('deletion=PASS');
      expect(await realAdapter.getItem('scipl_access_token')).toBe('prod_app_token_untouched');
    } finally {
      if (prevFlag === undefined) {
        delete process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC;
      } else {
        process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC = prevFlag;
      }
    }
  });
});
