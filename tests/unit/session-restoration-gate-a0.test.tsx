import React from 'react';

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, jest.fn()],
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useEffect: () => undefined,
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useReducer: (_reducer: unknown, init: unknown) => [init, jest.fn()],
    useRef: (val: unknown) => ({ current: val }),
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { apiClient } from '@/core/api/client';
import { AppError } from '@/core/errors/AppError';
import { secureStorage } from '@/core/storage/secureStorage';
import { useSessionStore } from '@/engines/session/session.service';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { StartupRecoveryScreen } from '@/features/auth/screens/StartupRecoveryScreen';
import { RootNavigator } from '@/navigation/RootNavigator';
import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

jest.mock('@/engines/realtime/realtime.service', () => ({
  realtimeService: {
    connect: jest.fn(),
    disconnect: jest.fn(),
  },
}));

jest.mock('@/engines/app-lock/appLock.service', () => ({
  appLockService: {
    initialize: jest.fn(),
    unlockWithBiometrics: jest.fn(async () => true),
    getLastAuthError: jest.fn(() => null),
  },
}));

jest.mock('@/shared/hooks/useAppState', () => ({
  useAppState: () => 'active',
}));

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      surface: '#FFFFFF',
      border: '#E2E8F0',
      primary: '#1D4ED8',
      warning: '#D97706',
      warningSoft: '#FEF3C7',
    },
    radius: { lg: 12, full: 999 },
    mode: 'light',
    isDark: false,
    toggleTheme: jest.fn(),
    setMode: jest.fn(),
  }),
}));

function makeProfile(overrides?: Partial<UnifiedUserProfile>): UnifiedUserProfile {
  return {
    accountId: '2',
    employeeId: 'SCPL26012516',
    organisationId: 'SCPL',
    displayName: 'ASHUTOSH CHIKHALKAR',
    phone: '7385726720',
    designation: 'Super Admin',
    roleAssignments: [
      {
        roleId: 'Super Admin',
        roleCode: 'Super Admin',
        roleName: 'Super Admin',
        scopeType: 'organisation',
        scopeId: 'SCPL',
        capabilities: ['tasks.read', 'attendance.view'],
      },
    ],
    memberships: {
      organisationId: 'SCPL',
      divisionIds: ['4'],
      teamIds: ['5'],
      projectIds: [],
    },
    effectiveCapabilities: ['tasks.read', 'attendance.view'],
    permissionVersion: 'backend-v1',
    ...overrides,
  };
}

function mockStoredRealSession(overrides?: Partial<{
  appLockEnabled: boolean;
  accessToken: string;
  refreshToken: string;
}>) {
  jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
  jest
    .spyOn(secureStorage, 'isAppLockEnabled')
    .mockResolvedValue(overrides?.appLockEnabled ?? false);
  jest
    .spyOn(secureStorage, 'getAccessToken')
    .mockResolvedValue(overrides?.accessToken ?? 'stored-access-token');
  jest
    .spyOn(secureStorage, 'getRefreshToken')
    .mockResolvedValue(overrides?.refreshToken ?? 'stored-refresh-token');
  jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
    version: 2,
    accountId: '2',
    employeeId: 'SCPL26012516',
    organisationId: 'SCPL',
    displayName: 'ASHUTOSH CHIKHALKAR',
    source: 'real',
    roleAssignments: makeProfile().roleAssignments,
    memberships: makeProfile().memberships,
    effectiveCapabilities: ['tasks.read'],
    permissionVersion: 'backend-v1',
  });
  jest.spyOn(secureStorage, 'saveSessionData').mockResolvedValue(undefined);
  jest.spyOn(secureStorage, 'saveTokens').mockResolvedValue(undefined);
}

describe('Gate A0 — Live API session persistence & cold-start restoration', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
    useSessionStore.setState({
      isAuthenticated: false,
      sessionSource: null,
      hasRestoredCredentials: false,
      isLocked: false,
      isRestoring: false,
      startupStatus: 'initializing',
      restoreErrorKind: null,
      restoreErrorMessage: null,
      accountId: '',
      employeeId: '',
      organisationId: '',
      roleAssignments: [],
      memberships: null,
      profile: null,
      user: null,
      capabilities: [],
    });
  });

  it('1. restores session cleanly on cold start with valid access token', async () => {
    mockStoredRealSession();
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockResolvedValue(makeProfile());

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(true);
    const s = useSessionStore.getState();
    expect(s.isAuthenticated).toBe(true);
    expect(s.startupStatus).toBe('authenticated');
    expect(s.sessionSource).toBe('real');
    expect(s.isLocked).toBe(false);
  });

  it('2-4. refreshes expired access token during restoreSession, persists rotated tokens, and retries /me', async () => {
    let currentAccess = 'expired-access-token';
    let currentRefresh = 'valid-refresh-token';
    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'isAppLockEnabled').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getAccessToken').mockImplementation(async () => currentAccess);
    jest.spyOn(secureStorage, 'getRefreshToken').mockImplementation(async () => currentRefresh);
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
      version: 2,
      accountId: '2',
      employeeId: 'SCPL26012516',
      organisationId: 'SCPL',
      displayName: 'ASHUTOSH CHIKHALKAR',
      source: 'real',
      roleAssignments: makeProfile().roleAssignments,
      memberships: makeProfile().memberships,
      effectiveCapabilities: ['tasks.read'],
      permissionVersion: 'backend-v1',
    });
    const saveTokensSpy = jest
      .spyOn(secureStorage, 'saveTokens')
      .mockImplementation(async (at, rt) => {
        currentAccess = at;
        currentRefresh = rt;
      });
    jest.spyOn(secureStorage, 'saveSessionData').mockResolvedValue(undefined);

    const refreshSpy = jest.spyOn(authRepository, 'refreshToken').mockResolvedValue({
      token: 'rotated-access-token',
      tokenType: 'Bearer',
      expiresAt: '',
      refreshToken: 'rotated-refresh-token',
      refreshTokenExpiresAt: '',
      user: {
        id: 2,
        employeeCode: 'SCPL26012516',
        fullName: 'ASHUTOSH CHIKHALKAR',
        mobileNo: '7385726720',
        role: 'Super Admin',
        divisionId: 4,
        sourceSystem: 'LOCAL',
        activeCompanies: ['SCPL'],
        permissions: [],
        teams: [],
      },
      permissions: [],
    });

    let meAttempts = 0;
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockImplementation(async () => {
      meAttempts += 1;
      if (meAttempts === 1) {
        // Simulate 401 handler invoking refreshAccessToken during restoreSession
        const newTok = await useSessionStore.getState().refreshAccessToken();
        if (!newTok) {
          throw new AppError({ title: 'Unauthorized', status: 401, detail: 'Expired JWT' });
        }
        meAttempts += 1;
        return makeProfile();
      }
      return makeProfile();
    });

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(true);
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(refreshSpy).toHaveBeenCalledWith('valid-refresh-token');
    expect(saveTokensSpy).toHaveBeenCalledWith('rotated-access-token', 'rotated-refresh-token');
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().user?.accessToken).toBe('rotated-access-token');
    expect(useSessionStore.getState().user?.refreshToken).toBe('rotated-refresh-token');
  });

  it('5. clears credentials and transitions to unauthenticated when refresh token is invalid (401)', async () => {
    mockStoredRealSession();
    const clearSpy = jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(authRepository, 'refreshToken').mockRejectedValue(
      new AppError({ title: 'Unauthorized', status: 401, detail: 'Invalid refresh token' })
    );
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockImplementation(async () => {
      const tok = await useSessionStore.getState().refreshAccessToken();
      if (!tok) {
        throw new AppError({ title: 'Unauthorized', status: 401, detail: 'Expired' });
      }
      return makeProfile();
    });

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(false);
    expect(clearSpy).toHaveBeenCalled();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().startupStatus).toBe('unauthenticated');
  });

  it('6. fails closed and clears credentials when session is revoked (403)', async () => {
    mockStoredRealSession();
    const clearSpy = jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockRejectedValue(
      new AppError({ title: 'Forbidden', status: 403, detail: 'Session revoked' })
    );

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(false);
    expect(clearSpy).toHaveBeenCalled();
    expect(useSessionStore.getState().startupStatus).toBe('unauthenticated');
  });

  it('7. preserves credentials and enters recovery state on temporary network failure', async () => {
    mockStoredRealSession();
    const clearSpy = jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockRejectedValue(
      new AppError({
        title: 'Backend Unavailable',
        status: 0,
        kind: 'network',
        detail: 'Network error',
      })
    );

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(false);
    expect(clearSpy).not.toHaveBeenCalled();
    const s = useSessionStore.getState();
    expect(s.isAuthenticated).toBe(false);
    expect(s.hasRestoredCredentials).toBe(true);
    expect(s.startupStatus).toBe('recovery');
    expect(s.restoreErrorKind).toBe('network');
  });

  it('8. deduplicates concurrent 401 refreshAccessToken calls via single-flight mutex', async () => {
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveTokens').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveSessionData').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearLogoutMarker').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('rt-1');
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockResolvedValue(makeProfile());

    await useSessionStore
      .getState()
      .activateSession({ accessToken: 'at-1', refreshToken: 'rt-1', source: 'real' }, makeProfile());

    const refreshSpy = jest.spyOn(authRepository, 'refreshToken').mockResolvedValue({
      token: 'at-2',
      tokenType: 'Bearer',
      expiresAt: '',
      refreshToken: 'rt-2',
      refreshTokenExpiresAt: '',
      user: {
        id: 2,
        employeeCode: 'SCPL26012516',
        fullName: 'ASHUTOSH',
        mobileNo: '7385726720',
        role: 'Super Admin',
        divisionId: 4,
        sourceSystem: 'LOCAL',
        activeCompanies: ['SCPL'],
        permissions: [],
        teams: [],
      },
      permissions: [],
    });

    const [t1, t2, t3] = await Promise.all([
      useSessionStore.getState().refreshAccessToken(),
      useSessionStore.getState().refreshAccessToken(),
      useSessionStore.getState().refreshAccessToken(),
    ]);

    expect(t1).toBe('at-2');
    expect(t2).toBe('at-2');
    expect(t3).toBe('at-2');
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it('9. refresh endpoint failure does not trigger recursive retries', async () => {
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveTokens').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveSessionData').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearLogoutMarker').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('rt-1');

    await useSessionStore
      .getState()
      .activateSession({ accessToken: 'at-1', refreshToken: 'rt-1', source: 'real' }, makeProfile());

    const refreshSpy = jest
      .spyOn(authRepository, 'refreshToken')
      .mockRejectedValue(new AppError({ title: 'Unauthorized', status: 401, detail: 'Bad RT' }));
    jest.spyOn(authRepository, 'revokeToken').mockResolvedValue(undefined);

    const tok = await useSessionStore.getState().refreshAccessToken();

    expect(tok).toBeNull();
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('10. ignores restoration result if user logs out during in-flight restoreSession', async () => {
    mockStoredRealSession();
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(authRepository, 'revokeToken').mockResolvedValue(undefined);

    let resolveMe!: (p: UnifiedUserProfile) => void;
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMe = resolve;
        })
    );

    const restorePromise = useSessionStore.getState().restoreSession();
    for (let i = 0; i < 10 && !resolveMe; i += 1) {
      await Promise.resolve();
    }
    await useSessionStore.getState().signOut();
    resolveMe(makeProfile());

    const ok = await restorePromise;
    expect(ok).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('11. ignores stale restoration result if a new login activates while restoreSession is pending', async () => {
    mockStoredRealSession();
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearLogoutMarker').mockResolvedValue(undefined);

    let resolveOldMe!: (p: UnifiedUserProfile) => void;
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveOldMe = resolve;
        })
    );

    const restorePromise = useSessionStore.getState().restoreSession();
    for (let i = 0; i < 10 && !resolveOldMe; i += 1) {
      await Promise.resolve();
    }

    const newerProfile = makeProfile({ accountId: '99', employeeId: 'EMP99', displayName: 'New User' });
    await useSessionStore
      .getState()
      .activateSession({ accessToken: 'new-at', refreshToken: 'new-rt', source: 'real' }, newerProfile);

    resolveOldMe(makeProfile());
    const ok = await restorePromise;

    expect(ok).toBe(false);
    expect(useSessionStore.getState().accountId).toBe('99');
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
  });

  it('12. handles secure-storage write failure without reporting refresh success', async () => {
    mockStoredRealSession();
    jest.spyOn(secureStorage, 'saveTokens').mockRejectedValue(new Error('Keystore locked'));
    jest.spyOn(authRepository, 'refreshToken').mockResolvedValue({
      token: 'at-2',
      tokenType: 'Bearer',
      expiresAt: '',
      refreshToken: 'rt-2',
      refreshTokenExpiresAt: '',
      user: {
        id: 2,
        employeeCode: 'SCPL26012516',
        fullName: 'ASHUTOSH',
        mobileNo: '7385726720',
        role: 'Super Admin',
        divisionId: 4,
        sourceSystem: 'LOCAL',
        activeCompanies: ['SCPL'],
        permissions: [],
        teams: [],
      },
      permissions: [],
    });
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockImplementation(async () => {
      const tok = await useSessionStore.getState().refreshAccessToken();
      if (!tok) {
        throw lastErrOrStorage();
      }
      return makeProfile();
    });
    function lastErrOrStorage() {
      return new Error('Keystore locked');
    }

    const ok = await useSessionStore.getState().restoreSession();
    expect(ok).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().startupStatus).toBe('recovery');
  });

  it('13. updates roles and permissions from server /me during restoreSession', async () => {
    mockStoredRealSession();
    const updatedProfile = makeProfile({
      effectiveCapabilities: ['tasks.read', 'employees.read', 'roles.manage'],
    });
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockResolvedValue(updatedProfile);

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(true);
    expect(useSessionStore.getState().capabilities).toEqual([
      'tasks.read',
      'employees.read',
      'roles.manage',
    ]);
    expect(secureStorage.saveSessionData).toHaveBeenCalledWith(
      expect.objectContaining({
        effectiveCapabilities: ['tasks.read', 'employees.read', 'roles.manage'],
      })
    );
  });

  it('14. preserves biometric app-lock when appLockEnabled is true on restore', async () => {
    mockStoredRealSession({ appLockEnabled: true });
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockResolvedValue(makeProfile());

    const ok = await useSessionStore.getState().restoreSession();

    expect(ok).toBe(true);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(true);
  });

  it('15. RootNavigator renders StartupRecoveryScreen instead of Login while initializing/restoring, and supports Retry', async () => {
    useSessionStore.setState({
      isAuthenticated: false,
      isRestoring: true,
      startupStatus: 'restoring',
    });

    const loadingEl = (RootNavigator as React.FC)({}) as React.ReactElement<{
      mode?: string;
    }>;
    expect(loadingEl.type).toBe(StartupRecoveryScreen);
    expect(loadingEl.props.mode).toBe('loading');

    useSessionStore.setState({
      isAuthenticated: false,
      isRestoring: false,
      startupStatus: 'recovery',
      restoreErrorKind: 'network',
    });
    const recoveryEl = (RootNavigator as React.FC)({}) as React.ReactElement<{
      mode?: string;
      errorKind?: string;
    }>;
    expect(recoveryEl.type).toBe(StartupRecoveryScreen);
    expect(recoveryEl.props.mode).toBe('recovery');
    expect(recoveryEl.props.errorKind).toBe('network');

    const retryMock = jest.fn(async () => true);
    const signOutMock = jest.fn(async () => undefined);
    const screenTree = (StartupRecoveryScreen as React.FC<{
      mode: 'loading' | 'recovery';
      errorKind?: 'network';
      onRetry?: () => Promise<boolean>;
      onSignOut?: () => Promise<void>;
    }>)({
      mode: 'recovery',
      errorKind: 'network',
      onRetry: retryMock,
      onSignOut: signOutMock,
    });

    const findByTestId = (
      node: unknown,
      testID: string
    ): React.ReactElement<{ onPress?: () => void }> | null => {
      if (!node || typeof node !== 'object' || !('props' in node)) {
        return null;
      }
      const el = node as React.ReactElement<{
        testID?: string;
        children?: unknown;
        onPress?: () => void;
      }>;
      if (el.props?.testID === testID) {
        return el;
      }
      const children = React.Children.toArray(el.props?.children as React.ReactNode);
      for (const child of children) {
        const found = findByTestId(child, testID);
        if (found) return found;
      }
      return null;
    };

    const retryBtn = findByTestId(screenTree, 'startup-retry-button');
    const signOutBtn = findByTestId(screenTree, 'startup-signout-button');
    expect(retryBtn).toBeTruthy();
    expect(signOutBtn).toBeTruthy();
    retryBtn?.props.onPress?.();
    signOutBtn?.props.onPress?.();
    expect(retryMock).toHaveBeenCalledTimes(1);
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it('16. rejects runtime mock session activation and prevents unauthenticated refreshAccessToken calls', async () => {
    jest.spyOn(apiClient, 'post');
    await expect(
      useSessionStore.getState().activateSession(
        { accessToken: '', refreshToken: '', source: 'dev_mock' as unknown as 'real' },
        makeProfile({ organisationId: 'org-dev-01', memberships: { organisationId: 'org-dev-01', divisionIds: [], teamIds: [], projectIds: [] } })
      )
    ).rejects.toThrow();

    const refreshed = await useSessionStore.getState().refreshAccessToken();
    expect(refreshed).toBeNull();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
