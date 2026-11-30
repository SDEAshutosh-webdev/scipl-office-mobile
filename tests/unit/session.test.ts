import { useSessionStore } from '@/engines/session/session.service';
import { secureStorage } from '@/core/storage/secureStorage';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';

describe('Session Engine (ID-01 & ACL-01)', () => {
  beforeEach(async () => {
    await useSessionStore.getState().signOut();
  });

  it('sets user session and persists tokens to secure storage', async () => {
    const mockSession = {
      userId: 'emp_101',
      name: 'Mahesh Gaikwad',
      phone: '+91 98220 99999',
      accessToken: 'jwt_test_token_101',
      refreshToken: 'rt_test_token_101',
    };

    const mockWorkspaces = [
      {
        workspaceId: '1',
        roleCode: 'Engineer',
        roleLabel: 'Assistant Engineer',
        scopeKind: 'Division' as const,
        permissionVersion: '1',
        capabilities: ['tasks.read', 'tasks.update_progress'],
        dashboardWidgets: ['taskKpis'],
      },
    ];

    await useSessionStore.getState().setUserSession(mockSession, mockWorkspaces);

    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().user?.name).toBe('Mahesh Gaikwad');

    const storedAccess = await secureStorage.getAccessToken();
    expect(storedAccess).toBe('jwt_test_token_101');
  });

  it('purges query cache and switches workspace on selectWorkspace', async () => {
    const clearSpy = jest.spyOn(queryClient, 'clear');

    const mockSession = {
      userId: 'emp_1',
      name: 'Ashok Rao',
      phone: '+91 98220 12345',
      accessToken: 'jwt_md',
      refreshToken: 'rt_md',
    };

    const mockWorkspaces = [
      {
        workspaceId: '1',
        roleCode: 'MD',
        roleLabel: 'Managing Director',
        scopeKind: 'Global' as const,
        permissionVersion: '1',
        capabilities: ['dashboard.read', 'tasks.assign'],
        dashboardWidgets: ['taskKpis'],
      },
      {
        workspaceId: '2',
        roleCode: 'TeamLead',
        roleLabel: 'Team Lead',
        scopeKind: 'Team' as const,
        permissionVersion: '1',
        capabilities: ['tasks.read'],
        dashboardWidgets: ['taskKpis'],
      },
    ];

    await useSessionStore.getState().setUserSession(mockSession, mockWorkspaces);
    expect(useSessionStore.getState().activeWorkspaceId).toBe('1');

    await useSessionStore.getState().selectWorkspace('2');

    expect(clearSpy).toHaveBeenCalled();
    expect(useSessionStore.getState().activeWorkspaceId).toBe('2');
    expect(useSessionStore.getState().capabilities).toEqual(['tasks.read']);
  });

  it('purges secure storage and unauthenticates user on signOut', async () => {
    await useSessionStore.getState().signOut();

    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().user).toBeNull();

    const storedAccess = await secureStorage.getAccessToken();
    expect(storedAccess).toBeNull();
  });

  it('invalidates auth, API credentials, and caches even when secureStorage.clearAll() throws', async () => {
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_101',
        name: 'Mahesh',
        phone: '+919823011223',
        accessToken: 'tok_clear_fail',
        refreshToken: 'ref_clear_fail',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'Employee',
          roleLabel: 'Employee',
          scopeKind: 'Division',
          scopeId: '1',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );

    queryClient.setQueryData(['tasks', '1'], [{ id: 'tsk_1' }]);
    const setTokenSpy = jest.spyOn(apiClient, 'setToken');
    const clearSpy = jest
      .spyOn(secureStorage, 'clearCredentials')
      .mockRejectedValueOnce(new Error('Keystore delete failed'));

    await useSessionStore.getState().signOut();

    expect(clearSpy).toHaveBeenCalled();
    expect(setTokenSpy).toHaveBeenCalledWith(null);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().user).toBeNull();
    expect(useSessionStore.getState().workspaces).toEqual([]);
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

    // Subsequent restoreSession (e.g., after process restart) must refuse old credentials
    clearSpy.mockRestore();
    expect(await useSessionStore.getState().restoreSession()).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  describe('Task 5 — Asynchronous Session Generation Isolation', () => {
    const originalUseMock = appConfig.useMockApi;

    afterEach(() => {
      appConfig.useMockApi = originalUseMock;
      jest.restoreAllMocks();
    });

    it('1. fences off logout during an in-flight token refresh', async () => {
      appConfig.useMockApi = false;
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'User 1',
          phone: '+919000000001',
          accessToken: 'tok_1',
          refreshToken: 'ref_1',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      let resolveRefresh!: (v: { accessToken: string; refreshToken: string }) => void;
      jest.spyOn(apiClient, 'post').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          })
      );

      const refreshPromise = useSessionStore.getState().refreshAccessToken();
      await new Promise((r) => setTimeout(r, 10));

      // Sign out while refresh is in flight
      await useSessionStore.getState().signOut();
      resolveRefresh({ accessToken: 'stale_refreshed_tok', refreshToken: 'stale_refreshed_rt' });

      expect(await refreshPromise).toBeNull();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(await secureStorage.getAccessToken()).toBeNull();
    });

    it('2. prevents Account A refresh completing after Account B login from overwriting Account B', async () => {
      appConfig.useMockApi = false;
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_A',
          name: 'User A',
          phone: '+919000000001',
          accessToken: 'tok_A',
          refreshToken: 'ref_A',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'Employee',
            roleLabel: 'Employee',
            scopeKind: 'Division',
            scopeId: '1',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      let resolveRefreshA!: (v: { accessToken: string; refreshToken: string }) => void;
      jest.spyOn(apiClient, 'post').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefreshA = resolve;
          })
      );

      const refreshAPromise = useSessionStore.getState().refreshAccessToken();
      await new Promise((r) => setTimeout(r, 10));

      // Account B logs in while Account A refresh is still pending
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_B',
          name: 'User B',
          phone: '+919000000002',
          accessToken: 'tok_B',
          refreshToken: 'ref_B',
        },
        [
          {
            workspaceId: '2',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['dashboard.read'],
            dashboardWidgets: [],
          },
        ]
      );

      resolveRefreshA({ accessToken: 'tok_A_refreshed', refreshToken: 'ref_A_refreshed' });
      expect(await refreshAPromise).toBeNull();
      expect(useSessionStore.getState().user?.userId).toBe('emp_B');
      expect(await secureStorage.getAccessToken()).toBe('tok_B');
    });

    it('3. prevents old session restoration completing after logout from restoring auth', async () => {
      appConfig.useMockApi = false;
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'User 1',
          phone: '+919000000001',
          accessToken: 'tok_1',
          refreshToken: 'ref_1',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      let resolveGet!: (v: unknown) => void;
      jest.spyOn(apiClient, 'get').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveGet = resolve;
          })
      );

      const restorePromise = useSessionStore.getState().restoreSession();
      await new Promise((r) => setTimeout(r, 10));

      await useSessionStore.getState().signOut();
      resolveGet([
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]);

      expect(await restorePromise).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
    });

    it('4. preserves final workspace A on rapid A -> B -> A switching', async () => {
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'Ashok Rao',
          phone: '+919822012345',
          accessToken: 'tok_ws',
          refreshToken: 'ref_ws',
        },
        [
          {
            workspaceId: 'A',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['dashboard.read'],
            dashboardWidgets: [],
          },
          {
            workspaceId: 'B',
            roleCode: 'Lead',
            roleLabel: 'Lead',
            scopeKind: 'Team',
            scopeId: '2',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      const pB = useSessionStore.getState().selectWorkspace('B');
      const pA = useSessionStore.getState().selectWorkspace('A');
      await Promise.all([pB, pA]);

      expect(useSessionStore.getState().activeWorkspaceId).toBe('A');
      expect((await secureStorage.getSessionData())?.activeWorkspaceId).toBe('A');
    });

    it('5. serializes concurrent session persistence so the latest session wins cleanly', async () => {
      const p1 = useSessionStore.getState().setUserSession(
        {
          userId: 'emp_first',
          name: 'First',
          phone: '+919000000001',
          accessToken: 'tok_first',
          refreshToken: 'ref_first',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'Employee',
            roleLabel: 'Employee',
            scopeKind: 'Division',
            scopeId: '1',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      const p2 = useSessionStore.getState().setUserSession(
        {
          userId: 'emp_second',
          name: 'Second',
          phone: '+919000000002',
          accessToken: 'tok_second',
          refreshToken: 'ref_second',
        },
        [
          {
            workspaceId: '2',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['dashboard.read'],
            dashboardWidgets: [],
          },
        ]
      );

      await Promise.all([p1, p2]);

      expect(useSessionStore.getState().user?.userId).toBe('emp_second');
      expect(await secureStorage.getAccessToken()).toBe('tok_second');
      expect((await secureStorage.getSessionData())?.user.userId).toBe('emp_second');
    });
  });

  describe('Phase 4A Final Targeted Corrections', () => {
    const originalUseMock = appConfig.useMockApi;

    afterEach(async () => {
      appConfig.useMockApi = originalUseMock;
      jest.restoreAllMocks();
      await secureStorage.clearAll();
    });

    it('persists logout tombstone before credential deletion, preserves it until new session succeeds, and handles combined failure', async () => {
      appConfig.useMockApi = false;
      const callOrder: string[] = [];
      const markSpy = jest.spyOn(secureStorage, 'markLoggedOut').mockImplementation(async () => {
        callOrder.push('markLoggedOut');
      });
      const clearCredsSpy = jest
        .spyOn(secureStorage, 'clearCredentials')
        .mockImplementation(async () => {
          callOrder.push('clearCredentials');
        });

      await useSessionStore.getState().signOut();
      expect(callOrder).toEqual(['markLoggedOut', 'clearCredentials']);
      markSpy.mockRestore();
      clearCredsSpy.mockRestore();

      // Real signOut: tombstone is preserved after cleanup
      await useSessionStore.getState().signOut();
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

      // Failed setUserSession must NOT remove the logout tombstone
      jest.spyOn(secureStorage, 'saveTokens').mockRejectedValueOnce(new Error('Write failed'));
      await expect(
        useSessionStore.getState().setUserSession(
          {
            userId: 'emp_fail',
            name: 'Fail',
            phone: '+919000000010',
            accessToken: 'tok_fail',
            refreshToken: 'rt_fail',
          },
          [
            {
              workspaceId: '1',
              roleCode: 'MD',
              roleLabel: 'MD',
              scopeKind: 'Global',
              permissionVersion: '1',
              capabilities: ['tasks.read'],
              dashboardWidgets: [],
            },
          ]
        )
      ).rejects.toThrow('Write failed');
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

      // Successful setUserSession removes the logout tombstone
      jest.restoreAllMocks();
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_ok',
          name: 'Ok User',
          phone: '+919000000011',
          accessToken: 'tok_ok',
          refreshToken: 'rt_ok',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );
      expect(await secureStorage.isMarkedLoggedOut()).toBe(false);

      // Combined marker-write + credential-deletion failure is handled explicitly
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      jest.spyOn(secureStorage, 'markLoggedOut').mockRejectedValueOnce(new Error('Marker write failed'));
      jest
        .spyOn(secureStorage, 'clearCredentials')
        .mockRejectedValueOnce(new Error('Credential delete failed'));

      await useSessionStore.getState().signOut();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().lastSignOutPersistenceError).toContain(
        'Server-side token revocation is required'
      );
      expect(errorSpy).toHaveBeenCalled();
    });

    it('preserves refreshPromise ownership so an old refresh cannot clear a newer session refresh mutex', async () => {
      appConfig.useMockApi = false;
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'User 1',
          phone: '+919000000001',
          accessToken: 'tok_1',
          refreshToken: 'rt_1',
        },
        ws
      );

      let resolveOldRefresh!: (v: { accessToken: string; refreshToken: string }) => void;
      let resolveNewRefresh!: (v: { accessToken: string; refreshToken: string }) => void;
      let postCallCount = 0;

      jest.spyOn(apiClient, 'post').mockImplementation(() => {
        postCallCount++;
        if (postCallCount === 1) {
          return new Promise((resolve) => {
            resolveOldRefresh = resolve;
          });
        }
        return new Promise((resolve) => {
          resolveNewRefresh = resolve;
        });
      });

      const oldRefresh = useSessionStore.getState().refreshAccessToken();
      await new Promise((r) => setTimeout(r, 10));

      // Switch to Session 2 and start its own refresh
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_2',
          name: 'User 2',
          phone: '+919000000002',
          accessToken: 'tok_2',
          refreshToken: 'rt_2',
        },
        ws
      );

      const newRefresh1 = useSessionStore.getState().refreshAccessToken();
      await new Promise((r) => setTimeout(r, 10));

      // Old refresh resolves and finishes its finally block; must NOT clear Session 2's mutex
      resolveOldRefresh({ accessToken: 'stale_tok_1', refreshToken: 'stale_rt_1' });
      expect(await oldRefresh).toBeNull();

      // A concurrent refresh in Session 2 must join the SAME in-flight promise (postCallCount stays 2)
      const newRefresh2 = useSessionStore.getState().refreshAccessToken();
      expect(postCallCount).toBe(2);

      resolveNewRefresh({ accessToken: 'fresh_tok_2', refreshToken: 'fresh_rt_2' });
      expect(await newRefresh1).toBe('fresh_tok_2');
      expect(await newRefresh2).toBe('fresh_tok_2');
    });

    it('clears API credentials and fails closed on empty server workspaces, malformed storage, failed validation, and stale restore generation', async () => {
      appConfig.useMockApi = false;
      const setTokenSpy = jest.spyOn(apiClient, 'setToken');
      const setUserSpy = jest.spyOn(apiClient, 'setActiveUserId');

      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_restore',
          name: 'Restore User',
          phone: '+919000000022',
          accessToken: 'tok_restore',
          refreshToken: 'rt_restore',
        },
        ws
      );

      // 1. Empty server workspaces
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce([]);
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(setTokenSpy).toHaveBeenLastCalledWith(null);
      expect(setUserSpy).toHaveBeenLastCalledWith(undefined);

      // 2. Failed server validation
      jest.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('401 Unauthorized'));
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(setTokenSpy).toHaveBeenLastCalledWith(null);
      expect(setUserSpy).toHaveBeenLastCalledWith(undefined);

      // 3. Newer session started during in-flight restore is NOT clobbered when old restore fails
      let rejectOldRestore!: (err: Error) => void;
      jest.spyOn(apiClient, 'get').mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectOldRestore = reject;
          })
      );
      const staleRestore = useSessionStore.getState().restoreSession();
      await new Promise((r) => setTimeout(r, 10));

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_newer',
          name: 'Newer User',
          phone: '+919000000033',
          accessToken: 'tok_newer',
          refreshToken: 'rt_newer',
        },
        ws
      );
      rejectOldRestore(new Error('Old restore failed'));
      expect(await staleRestore).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().user?.userId).toBe('emp_newer');

      // 4. Malformed storage with leftover access token clears credentials and fails closed
      const { NativeSecureStorageAdapter } = require('@/native/adapters/secureStorage.adapter');
      const adapter = new NativeSecureStorageAdapter('real');
      await adapter.setItem('scipl_user_session', '{corrupted');
      await adapter.setItem('scipl_access_token', 'orphan_token');
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(await secureStorage.getAccessToken()).toBeNull();
    });

    it('invalidates previous account credentials, requests, cache, and state on account replacement (same workspaceId and failed replacement)', async () => {
      appConfig.useMockApi = false;
      const sharedWs = [
        {
          workspaceId: '1',
          roleCode: 'Employee',
          roleLabel: 'Employee',
          scopeKind: 'Division' as const,
          scopeId: '1',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_A',
          name: 'Account A',
          phone: '+919000000041',
          accessToken: 'tok_A',
          refreshToken: 'rt_A',
        },
        sharedWs
      );

      queryClient.setQueryData(['tasks', '1'], [{ id: 'tsk_A_secret' }]);
      const cancelSpy = jest.spyOn(apiClient, 'cancelWorkspaceRequests');

      // Replace with Account B sharing the exact same workspaceId ('1')
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_B',
          name: 'Account B',
          phone: '+919000000042',
          accessToken: 'tok_B',
          refreshToken: 'rt_B',
        },
        sharedWs
      );

      expect(cancelSpy).toHaveBeenCalled();
      expect(queryClient.getQueryData(['tasks', '1'])).toBeUndefined();
      expect(useSessionStore.getState().user?.userId).toBe('emp_B');

      // Failed replacement from Account B -> Account C must still invalidate Account B completely
      queryClient.setQueryData(['tasks', '1'], [{ id: 'tsk_B_secret' }]);
      jest.spyOn(secureStorage, 'saveTokens').mockRejectedValueOnce(new Error('Keychain write error'));

      await expect(
        useSessionStore.getState().setUserSession(
          {
            userId: 'emp_C',
            name: 'Account C',
            phone: '+919000000043',
            accessToken: 'tok_C',
            refreshToken: 'rt_C',
          },
          sharedWs
        )
      ).rejects.toThrow('Keychain write error');

      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
      expect(queryClient.getQueryData(['tasks', '1'])).toBeUndefined();
    });
  });

  describe('Phase 4A Micro Patch — Session Lifecycle Corrections', () => {
    const originalUseMock = appConfig.useMockApi;

    afterEach(async () => {
      appConfig.useMockApi = originalUseMock;
      jest.restoreAllMocks();
      await secureStorage.clearAll();
    });

    it('1. waits for all delayed deletions via Promise.allSettled before advancing persistence queue', async () => {
      const { secureStorageAdapter } = require('@/native/adapters/secureStorage.adapter');
      const events: string[] = [];
      let resolveDelayedDelete!: () => void;

      jest.spyOn(secureStorageAdapter, 'removeItem').mockImplementation(async (key: unknown) => {
        if (key === 'scipl_access_token') {
          events.push('reject_access');
          throw new Error('Access token delete failed');
        }
        if (key === 'scipl_refresh_token') {
          await new Promise<void>((resolve) => {
            resolveDelayedDelete = () => {
              events.push('resolve_delayed_refresh');
              resolve();
            };
          });
          return;
        }
        events.push(`delete_${key}`);
      });

      const clearPromise = secureStorage.clearCredentials();
      await new Promise((r) => setTimeout(r, 15));
      // Must NOT have settled yet while delayed refresh deletion is still active
      let settled = false;
      clearPromise.then(
        () => {
          settled = true;
        },
        () => {
          settled = true;
        }
      );
      await new Promise((r) => setTimeout(r, 10));
      expect(settled).toBe(false);

      resolveDelayedDelete();
      await expect(clearPromise).rejects.toThrow('Access token delete failed');
      expect(events).toContain('resolve_delayed_refresh');
    });

    it('2. persists invalidation marker before destructive account replacement and stays fail-closed on failure', async () => {
      appConfig.useMockApi = false;
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_A',
          name: 'Account A',
          phone: '+919000000051',
          accessToken: 'tok_A',
          refreshToken: 'rt_A',
        },
        ws
      );

      const order: string[] = [];
      const markSpy = jest.spyOn(secureStorage, 'markLoggedOut');
      markSpy.mockImplementation(async () => {
        order.push('markLoggedOut');
        const { secureStorageAdapter } = require('@/native/adapters/secureStorage.adapter');
        await secureStorageAdapter.setItem('scipl_logout_tombstone', '1');
      });
      jest.spyOn(secureStorage, 'clearCredentials').mockImplementationOnce(async () => {
        order.push('clearCredentials');
        throw new Error('Credential deletion failed during replacement');
      });

      await expect(
        useSessionStore.getState().setUserSession(
          {
            userId: 'emp_B',
            name: 'Account B',
            phone: '+919000000052',
            accessToken: 'tok_B',
            refreshToken: 'rt_B',
          },
          ws
        )
      ).rejects.toThrow('Credential deletion failed during replacement');

      expect(order).toEqual(['markLoggedOut', 'clearCredentials']);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);
      expect(await useSessionStore.getState().restoreSession()).toBe(false);
    });

    it('3. prevents refresh operations from starting after logout or during invalid session states', async () => {
      appConfig.useMockApi = false;
      const postSpy = jest.spyOn(apiClient, 'post');

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_refresh_guard',
          name: 'Guard User',
          phone: '+919000000061',
          accessToken: 'tok_guard',
          refreshToken: 'rt_guard',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      await useSessionStore.getState().signOut();
      expect(await useSessionStore.getState().refreshAccessToken()).toBeNull();
      expect(postSpy).not.toHaveBeenCalled();

      // Even if store state were inconsistent while logout tombstone is present, refresh refuses to call /auth/refresh
      useSessionStore.setState({
        isAuthenticated: true,
        user: {
          userId: 'emp_stale',
          name: 'Stale',
          phone: '+919000000062',
          accessToken: 'tok_stale',
          refreshToken: 'rt_stale',
        },
      });
      expect(await useSessionStore.getState().refreshAccessToken()).toBeNull();
      expect(postSpy).not.toHaveBeenCalled();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
    });

    it('4. immediately invalidates credentials, requests, and caches on failed restoration', async () => {
      appConfig.useMockApi = false;
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_restore_fail',
          name: 'Restore Fail',
          phone: '+919000000071',
          accessToken: 'tok_rf',
          refreshToken: 'rt_rf',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read'],
            dashboardWidgets: [],
          },
        ]
      );

      queryClient.setQueryData(['tasks', '1'], [{ id: 'tsk_cached' }]);
      const setTokenSpy = jest.spyOn(apiClient, 'setToken');
      const cancelSpy = jest.spyOn(apiClient, 'cancelWorkspaceRequests');
      jest.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('Server validation failed'));

      expect(await useSessionStore.getState().restoreSession()).toBe(false);
      expect(setTokenSpy).toHaveBeenLastCalledWith(null);
      expect(cancelSpy).toHaveBeenCalled();
      expect(queryClient.getQueryData(['tasks', '1'])).toBeUndefined();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().hasRestoredCredentials).toBe(true);
    });

    it('5. prevents overlapping restoration, logout, and token refresh from reactivating an invalidated session', async () => {
      appConfig.useMockApi = false;
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_overlap',
          name: 'Overlap User',
          phone: '+919000000081',
          accessToken: 'tok_ov',
          refreshToken: 'rt_ov',
        },
        ws
      );

      let resolveRefresh!: (v: { accessToken: string; refreshToken: string }) => void;
      jest.spyOn(apiClient, 'post').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          })
      );
      let resolveRestore!: (v: unknown) => void;
      jest.spyOn(apiClient, 'get').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRestore = resolve;
          })
      );

      const refreshP = useSessionStore.getState().refreshAccessToken();
      const restoreP = useSessionStore.getState().restoreSession();
      await new Promise((r) => setTimeout(r, 10));

      // Sign out while BOTH refresh and restore are in flight
      await useSessionStore.getState().signOut();

      resolveRefresh({ accessToken: 'tok_revived', refreshToken: 'rt_revived' });
      resolveRestore(ws);

      expect(await refreshP).toBeNull();
      expect(await restoreP).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
      expect(await secureStorage.getAccessToken()).toBeNull();
    });

    it('6. preserves app lock after process termination and restoreSession when appLockEnabled is true', async () => {
      appConfig.useMockApi = false;
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_lock_restore',
          name: 'Locked Restore',
          phone: '+919000000091',
          accessToken: 'tok_lr',
          refreshToken: 'rt_lr',
        },
        ws
      );
      await useSessionStore.getState().setAppLockEnabled(true);

      // Simulate process termination (in-memory store reset)
      useSessionStore.setState({
        isAuthenticated: false,
        hasRestoredCredentials: false,
        isLocked: false,
        user: null,
        workspaces: [],
        capabilities: [],
      });

      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        accountId: 'u1',
        employeeId: 'emp-u1',
        organisationId: 'org-scipl',
        roleAssignments: [],
        memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
      });
      expect(await useSessionStore.getState().restoreSession()).toBe(true);
      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().isLocked).toBe(true);

      // If appLockEnabled is explicitly false, restored session is unlocked
      await useSessionStore.getState().setAppLockEnabled(false);
      useSessionStore.setState({ isAuthenticated: false, isLocked: false, user: null });
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        accountId: 'u1',
        employeeId: 'emp-u1',
        organisationId: 'org-scipl',
        roleAssignments: [],
        memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
      });
      expect(await useSessionStore.getState().restoreSession()).toBe(true);
      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().isLocked).toBe(false);
    });

    it('7. prevents overlapping restoreSession and pending refresh within the same generation from reactivating an invalidated session', async () => {
      appConfig.useMockApi = false;
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_same_gen',
          name: 'Same Gen',
          phone: '+919000000092',
          accessToken: 'tok_sg',
          refreshToken: 'rt_sg',
        },
        ws
      );

      let resolveRefresh!: (v: { accessToken: string; refreshToken: string }) => void;
      jest.spyOn(apiClient, 'post').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
          })
      );

      let rejectRestore!: (err: Error) => void;
      const getSpy = jest.spyOn(apiClient, 'get').mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectRestore = reject;
          })
      );

      const refreshP = useSessionStore.getState().refreshAccessToken();
      const restoreP1 = useSessionStore.getState().restoreSession();
      const restoreP2 = useSessionStore.getState().restoreSession();
      await new Promise((r) => setTimeout(r, 10));

      // Single-flight restorePromise deduplicated overlapping calls
      expect(getSpy).toHaveBeenCalledTimes(1);

      // Restore fails -> bumps generation & invalidates session
      rejectRestore(new Error('401 Unauthorized'));
      expect(await restoreP1).toBe(false);
      expect(await restoreP2).toBe(false);

      // Pending refresh from the pre-failure generation completes -> MUST NOT reactivate
      resolveRefresh({ accessToken: 'tok_reactivated', refreshToken: 'rt_reactivated' });
      expect(await refreshP).toBeNull();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
    });

    it('8. revalidates generation after pending enrollBiometricGate/clearEnrollmentInvalidation during logout and account replacement', async () => {
      appConfig.useMockApi = false;
      const { biometricAdapter } = require('@/native/adapters/biometric.adapter');
      const ws = [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global' as const,
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ];

      let resolveEnroll1!: () => void;
      jest.spyOn(biometricAdapter, 'enrollBiometricGate').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveEnroll1 = () => resolve({ success: true });
          })
      );

      // Case A: Logout occurs while enrollBiometricGate is pending -> session 1 must NOT activate
      const login1P = useSessionStore.getState().setUserSession(
        {
          userId: 'emp_pending_logout',
          name: 'Pending Logout',
          phone: '+919000000101',
          accessToken: 'tok_pl',
          refreshToken: 'rt_pl',
        },
        ws
      );
      await new Promise((r) => setTimeout(r, 15));
      const signOutP = useSessionStore.getState().signOut();
      resolveEnroll1();
      await Promise.all([login1P, signOutP]);

      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();

      // Case B: Account B replaces Account A while Account A's enrollBiometricGate is pending -> Account B wins
      let resolveEnrollA!: () => void;
      jest.spyOn(biometricAdapter, 'enrollBiometricGate').mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveEnrollA = () => resolve({ success: true });
          })
      );

      const loginAP = useSessionStore.getState().setUserSession(
        {
          userId: 'emp_replace_A',
          name: 'Replace A',
          phone: '+919000000102',
          accessToken: 'tok_ra',
          refreshToken: 'rt_ra',
        },
        ws
      );
      await new Promise((r) => setTimeout(r, 15));
      const loginBP = useSessionStore.getState().setUserSession(
        {
          userId: 'emp_replace_B',
          name: 'Replace B',
          phone: '+919000000103',
          accessToken: 'tok_rb',
          refreshToken: 'rt_rb',
        },
        ws
      );
      resolveEnrollA();
      await Promise.all([loginAP, loginBP]);

      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().user?.userId).toBe('emp_replace_B');
    });
  });
});
