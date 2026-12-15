import React from 'react';

const mockHookState = {
  slots: [] as unknown[],
  cursor: 0,
};

function resetHookSlots() {
  mockHookState.slots.length = 0;
  mockHookState.cursor = 0;
}

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = typeof init === 'function' ? (init as () => unknown)() : init;
      }
      const setState = (val: unknown) => {
        mockHookState.slots[idx] =
          typeof val === 'function' ? val(mockHookState.slots[idx]) : val;
      };
      return [mockHookState.slots[idx], setState];
    },
    useRef: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = { current: init };
      }
      return mockHookState.slots[idx];
    },
    useEffect: () => undefined,
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => {
  const { lightColors } = require('@/design-system/tokens/colors');
  const { spacing } = require('@/design-system/tokens/spacing');
  const { typography } = require('@/design-system/tokens/typography');
  const { radius } = require('@/design-system/tokens/radius');
  const { motion, hitTargets } = require('@/design-system/tokens/motion');
  const { elevation } = require('@/design-system/tokens/elevation');
  return {
    ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
    useAppTheme: () => ({
      theme: lightColors,
      mode: 'light',
      isDark: false,
      setMode: jest.fn(),
      spacing,
      typography,
      radius,
      motion,
      hitTargets,
      elevation,
    }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('@/features/auth/hooks/useAuth', () => {
  const { authRepository } = require('@/features/auth/repositories/auth.repository');
  return {
    useRequestOtpMutation: () => ({
      mutateAsync: (mobileNo: string) => authRepository.requestOtp(mobileNo),
    }),
    useVerifyOtpMutation: () => ({
      mutateAsync: (vars: { mobileNo: string; otp: string }) =>
        authRepository.verifyOtp(vars.mobileNo, vars.otp),
    }),
  };
});

import { apiClient } from '@/core/api/client';
import { AppError } from '@/core/errors/AppError';
import { secureStorage } from '@/core/storage/secureStorage';
import { useSessionStore } from '@/engines/session/session.service';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { dashboardRepository } from '@/features/dashboard/repositories/dashboard.repository';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { activateTestSession } from '../helpers/sessionTestHelper';

function findElements(
  node: unknown,
  predicate: (el: { type?: unknown; props?: Record<string, unknown> }) => boolean
): Array<{ type?: unknown; props: Record<string, unknown> }> {
  const out: Array<{ type?: unknown; props: Record<string, unknown> }> = [];
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    for (const item of node) out.push(...findElements(item, predicate));
    return out;
  }
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (predicate(el)) {
    out.push({ type: el.type, props: el.props ?? {} });
  }
  if (el.props?.children) {
    out.push(...findElements(el.props.children, predicate));
  }
  return out;
}

function renderLoginScreen() {
  mockHookState.cursor = 0;
  return LoginScreen({});
}

function makeExpiringJwt(expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({ sub: '1', exp: Math.floor(Date.now() / 1000) + expOffsetSeconds })
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

function makeLoginDto(token: string, refreshToken: string) {
  return {
    token,
    refreshToken,
    tokenType: 'Bearer',
    expiresAt: new Date(Date.now() + 300_000).toISOString(),
    refreshTokenExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    user: {
      id: 1,
      employeeCode: 'E1',
      fullName: 'Test User',
      mobileNo: '9822012345',
      role: 'EMPLOYEE',
      divisionId: 1,
      sourceSystem: 'LOCAL',
      activeCompanies: ['SCPL'],
      permissions: [],
      teams: [],
    },
    permissions: [],
  };
}

describe('Final Runtime Defect Closure Tests', () => {
  const axiosInstance = (
    apiClient as unknown as { instance: { defaults: { adapter?: unknown } } }
  ).instance;
  const originalAdapter = axiosInstance.defaults.adapter;

  beforeEach(() => {
    resetHookSlots();
  });

  afterEach(async () => {
    axiosInstance.defaults.adapter = originalAdapter;
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('1a. proactive refresh aborts dispatch when session ownership changes mid-refresh', async () => {
    const expiringJwt = makeExpiringJwt(10);
    await activateTestSession(
      { accountId: 'emp-A', organisationId: 'org-A' },
      { accessToken: expiringJwt, refreshToken: 'rt-A' }
    );

    let resolveRefresh!: (v: ReturnType<typeof makeLoginDto>) => void;
    jest.spyOn(authRepository, 'refreshToken').mockImplementationOnce(
      () => new Promise((resolve) => { resolveRefresh = resolve; }) as never
    );

    let adapterDispatched = false;
    axiosInstance.defaults.adapter = async (config: unknown) => {
      adapterDispatched = true;
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
    };

    const reqPromise = apiClient.get('/api/Tasks');
    await new Promise((r) => setTimeout(r, 15));

    await activateTestSession(
      { accountId: 'emp-B', organisationId: 'org-B' },
      { accessToken: 'tok-B', refreshToken: 'rt-B' }
    );
    resolveRefresh(makeLoginDto('tok-A-new', 'rt-A-new'));

    await expect(reqPromise).rejects.toMatchObject({ status: 401 });
    expect(adapterDispatched).toBe(false);
  });

  it('1c. expiring JWT proactive refresh timeout preserves timeout AppError and prevents duplicate refresh', async () => {
    const expiringJwt = makeExpiringJwt(10);
    await activateTestSession(
      { accountId: 'emp-timeout-proactive', organisationId: 'org-1' },
      { accessToken: expiringJwt, refreshToken: 'rt-1' }
    );
    const refreshSpy = jest
      .spyOn(authRepository, 'refreshToken')
      .mockRejectedValueOnce(new AppError({ title: 'Timeout', status: 408, kind: 'timeout', detail: 'Timed out' }));

    let adapterDispatched = false;
    axiosInstance.defaults.adapter = async (config: unknown) => {
      adapterDispatched = true;
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
    };

    await expect(apiClient.get('/api/Tasks')).rejects.toMatchObject({ kind: 'timeout' });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(adapterDispatched).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
  });

  it('1b. retried 401 and explicit-token requests reject stale 200 responses after session change', async () => {
    await activateTestSession({ accountId: 'emp-retry-A' }, { accessToken: 'tok-old-A', refreshToken: 'rt-A' });
    jest.spyOn(authRepository, 'refreshToken').mockResolvedValueOnce(makeLoginDto('tok-new-A', 'rt-A2'));

    let resolveRetryResponse!: () => void;
    let attempt = 0;
    axiosInstance.defaults.adapter = async (config: unknown) => {
      attempt += 1;
      if (attempt === 1) {
        throw { config, response: { status: 401, data: { message: 'Expired' } } };
      }
      await new Promise<void>((resolve) => { resolveRetryResponse = resolve; });
      return { data: { leak: 'emp-A-secret' }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const retryReq = apiClient.get('/api/Tasks');
    await new Promise((r) => setTimeout(r, 20));
    apiClient.setSessionGeneration(999);
    apiClient.setActiveUserId('emp-retry-B');
    resolveRetryResponse();

    await expect(retryReq).rejects.toMatchObject({ status: 401 });

    let resolveExplicit!: () => void;
    axiosInstance.defaults.adapter = async (config: unknown) => {
      await new Promise<void>((resolve) => { resolveExplicit = resolve; });
      return { data: { leak: 'explicit' }, status: 200, statusText: 'OK', headers: {}, config };
    };
    const explicitReq = apiClient.get('/api/Auth/me', { headers: { Authorization: 'Bearer explicit-tok' } });
    await new Promise((r) => setTimeout(r, 10));
    apiClient.setSessionGeneration(1000);
    resolveExplicit();
    await expect(explicitReq).rejects.toMatchObject({ status: 401 });
  });

  it('2. credential persistence failure after rotation transitions to protected recovery instead of leaving isAuthenticated=true', async () => {
    await activateTestSession({ accountId: 'acc-persist-fail' }, { accessToken: 'tok-1', refreshToken: 'rt-1' });
    jest.spyOn(authRepository, 'refreshToken').mockResolvedValueOnce(makeLoginDto('tok-2', 'rt-2'));
    jest.spyOn(secureStorage, 'saveTokens').mockRejectedValueOnce(new Error('Keystore full'));

    const res = await useSessionStore.getState().refreshAccessToken();
    expect(res).toBeNull();
    const state = useSessionStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.startupStatus).toBe('recovery');
    expect(state.restoreErrorKind).toBe('storage');
  });

  it('3. LoginScreen retries Auth/me without repeating verifyOtp and clears pendingAuth on 401', async () => {
    const sendOtpSpy = jest.spyOn(authRepository, 'requestOtp').mockResolvedValue({
      mobileNo: '9822012345',
      expiresInSeconds: 300,
      message: 'OTP sent',
    });
    const verifyOtpSpy = jest
      .spyOn(authRepository, 'verifyOtp')
      .mockResolvedValueOnce(makeLoginDto('otp-tok-1', 'otp-rt-1'));
    const profileSpy = jest
      .spyOn(authRepository, 'fetchProfileWithToken')
      .mockRejectedValueOnce(new AppError({ title: 'Timeout', status: 408, kind: 'timeout', detail: 'Timed out' }))
      .mockResolvedValueOnce({
        accountId: 'acc-login-1',
        employeeId: 'emp-login-1',
        organisationId: 'SCPL',
        displayName: 'Login User',
        phone: '9822012345',
        permissionVersion: 'v1',
        roleAssignments: [],
        memberships: { organisationId: 'SCPL', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: [],
      });

    let tree = renderLoginScreen();
    const phoneInput = findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')[0];
    (phoneInput.props.onChangeText as (v: string) => void)('9822012345');

    tree = renderLoginScreen();
    const getOtpBtn = findElements(
      tree,
      (el) => typeof el.props?.label === 'string' && el.props.label.includes('One-Time Password')
    )[0];
    await (getOtpBtn.props.onPress as () => Promise<void>)();
    expect(sendOtpSpy).toHaveBeenCalledTimes(1);

    tree = renderLoginScreen();
    const otpInput = findElements(tree, (el) => el.props?.keyboardType === 'number-pad')[0];
    (otpInput.props.onChangeText as (v: string) => void)('123456');

    tree = renderLoginScreen();
    const verifyBtn = findElements(
      tree,
      (el) => typeof el.props?.label === 'string' && el.props.label.includes('Verify')
    )[0];
    await (verifyBtn.props.onPress as () => Promise<void>)();
    expect(verifyOtpSpy).toHaveBeenCalledTimes(1);
    expect(profileSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);

    // Retry button is shown; tapping it retries fetchProfileWithToken without repeating verifyOtp
    tree = renderLoginScreen();
    const retryBtn = findElements(tree, (el) => el.props?.label === 'Retry Loading Profile')[0];
    expect(retryBtn).toBeTruthy();
    await (retryBtn.props.onPress as () => Promise<void>)();
    expect(verifyOtpSpy).toHaveBeenCalledTimes(1);
    expect(profileSpy).toHaveBeenCalledTimes(2);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);

    // Definitive 401 on fetchProfileWithToken clears pendingAuth so user isn't trapped
    await useSessionStore.getState().signOut();
    resetHookSlots();
    verifyOtpSpy.mockResolvedValueOnce(makeLoginDto('otp-tok-2', 'otp-rt-2'));
    profileSpy.mockRejectedValueOnce(new AppError({ title: 'Unauthorized', status: 401, detail: 'Expired' }));

    tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')[0].props.onChangeText as (v: string) => void)('9822012345');
    tree = renderLoginScreen();
    await (findElements(tree, (el) => typeof el.props?.label === 'string' && el.props.label.includes('One-Time Password'))[0].props.onPress as () => Promise<void>)();
    tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'number-pad')[0].props.onChangeText as (v: string) => void)('123456');
    tree = renderLoginScreen();
    await (findElements(tree, (el) => typeof el.props?.label === 'string' && el.props.label.includes('Verify'))[0].props.onPress as () => Promise<void>)();

    tree = renderLoginScreen();
    expect(findElements(tree, (el) => el.props?.label === 'Retry Loading Profile')).toHaveLength(0);
  });

  it('3b. cancelling LoginScreen during sendOtp or verifyOtp/fetchProfile prevents stale step or session activation', async () => {
    let resolveSendOtp!: (v: { mobileNo: string; expiresInSeconds: number; message: string }) => void;
    jest.spyOn(authRepository, 'requestOtp').mockImplementationOnce(
      () => new Promise((resolve) => { resolveSendOtp = resolve; })
    );

    let tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')[0].props.onChangeText as (v: string) => void)('9822012345');
    tree = renderLoginScreen();
    const sendPromise = (
      findElements(tree, (el) => typeof el.props?.label === 'string' && el.props.label.includes('One-Time Password'))[0].props.onPress as () => Promise<void>
    )();

    // Change phone while sendOtp is in flight
    tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')[0].props.onChangeText as (v: string) => void)('9822099999');
    resolveSendOtp({ mobileNo: '9822012345', expiresInSeconds: 300, message: 'OTP' });
    await sendPromise;

    tree = renderLoginScreen();
    expect(findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')).toHaveLength(1);
    expect(findElements(tree, (el) => el.props?.keyboardType === 'number-pad')).toHaveLength(0);

    // Cancel during verifyOtp / fetchProfileWithToken prevents activateSession
    resetHookSlots();
    jest.spyOn(authRepository, 'requestOtp').mockResolvedValueOnce({
      mobileNo: '9822012345',
      expiresInSeconds: 300,
      message: 'OTP',
    });
    let resolveVerify!: (v: ReturnType<typeof makeLoginDto>) => void;
    jest.spyOn(authRepository, 'verifyOtp').mockImplementationOnce(
      () => new Promise((resolve) => { resolveVerify = resolve; }) as never
    );
    const activateSpy = jest.spyOn(useSessionStore.getState(), 'activateSession');

    tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'phone-pad')[0].props.onChangeText as (v: string) => void)('9822012345');
    tree = renderLoginScreen();
    await (findElements(tree, (el) => typeof el.props?.label === 'string' && el.props.label.includes('One-Time Password'))[0].props.onPress as () => Promise<void>)();
    tree = renderLoginScreen();
    (findElements(tree, (el) => el.props?.keyboardType === 'number-pad')[0].props.onChangeText as (v: string) => void)('123456');
    tree = renderLoginScreen();
    const verifyPromise = (
      findElements(tree, (el) => typeof el.props?.label === 'string' && el.props.label.includes('Verify'))[0].props.onPress as () => Promise<void>
    )();

    // Press "Change mobile number" while verifyOtp is in flight
    tree = renderLoginScreen();
    const cancelBtn = findElements(
      tree,
      (el) => typeof el.props?.onPress === 'function' && el.props?.hitSlop === 8
    )[0];
    (cancelBtn.props.onPress as () => void)();
    resolveVerify(makeLoginDto('stale-tok', 'stale-rt'));
    await verifyPromise;

    expect(activateSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('3c. cancelling during secure credential persistence rolls back credentials and preserves newer session credentials', async () => {
    await secureStorage.clearAll();

    // Cancel during persistNewRealSession before commit
    let shouldCommit = true;
    let resolveSaveTokens!: () => void;
    const origSave = secureStorage.saveTokens.bind(secureStorage);
    jest.spyOn(secureStorage, 'saveTokens').mockImplementationOnce(
      (at, rt) =>
        new Promise<void>((resolve) => {
          resolveSaveTokens = () => {
            void origSave(at, rt).then(resolve);
          };
        })
    );

    const profileA = {
      accountId: 'acc-cancel-persist',
      employeeId: 'emp-cp',
      organisationId: 'org-1',
      displayName: 'Cancel User',
      phone: '9822012345',
      permissionVersion: 'v1',
      roleAssignments: [],
      memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
      effectiveCapabilities: [],
    };
    const pA = useSessionStore
      .getState()
      .activateSession({ accessToken: 'tok-cancel', refreshToken: 'rt-cancel' }, profileA, () => shouldCommit);

    await new Promise((r) => setTimeout(r, 15));
    shouldCommit = false;
    resolveSaveTokens();
    expect(await pA).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(await secureStorage.getAccessToken()).toBeNull();
    expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

    // Newer login starting while older login is cancelling does not lose newer credentials
    let shouldCommitOld = true;
    let resolveOldSave!: () => void;
    jest.spyOn(secureStorage, 'saveTokens').mockImplementationOnce(
      (at, rt) =>
        new Promise<void>((resolve) => {
          resolveOldSave = () => {
            void origSave(at, rt).then(resolve);
          };
        })
    );
    const pOld = useSessionStore
      .getState()
      .activateSession({ accessToken: 'tok-old', refreshToken: 'rt-old' }, profileA, () => shouldCommitOld);
    await new Promise((r) => setTimeout(r, 15));
    shouldCommitOld = false;

    const pNew = useSessionStore.getState().activateSession(
      { accessToken: 'tok-new-winner', refreshToken: 'rt-new-winner' },
      { ...profileA, accountId: 'acc-new-winner' }
    );
    resolveOldSave();
    expect(await pOld).toBe(false);
    expect(await pNew).toBe(true);
    expect(useSessionStore.getState().accountId).toBe('acc-new-winner');
    expect(await secureStorage.getAccessToken()).toBe('tok-new-winner');
  });

  it('5. dashboardRepository.getHomeDashboard calls /api/Dashboard/home and unwraps ApiResponse<HomeDashboardDto>', async () => {
    await activateTestSession({ accountId: 'acc-dash' });
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        asOf: '2026-12-14T19:00:00Z',
        period: 'week',
        fromDate: '2026-12-08',
        toDate: '2026-12-14',
        taskKpis: { total: 12, open: 5, closed: 7, hold: 1, reopened: 0, completionPercentage: 58 },
        dailySummary: { assignedToday: 3, dueToday: 2, myActions: 4 },
        divisions: [
          { divisionId: 3, code: 'GIS', name: 'GIS Division', memberCount: 25, openTasks: 5, closedTasks: 7, completionPercentage: 58 },
        ],
      },
    });

    const result = await dashboardRepository.getHomeDashboard('week', undefined, {
      divisionId: '3',
    });

    expect(getSpy).toHaveBeenCalledWith(
      '/api/Dashboard/home',
      expect.objectContaining({
        params: expect.objectContaining({ period: 'week', divisionId: 3 }),
      })
    );
    expect(result.period).toBe('week');
    expect(result.taskSummary.total).toBe(12);
    expect(result.attendanceSummary).toBeNull();
    expect(result.teams).toBeNull();
    expect(result.projects).toBeNull();
    expect(result.people).toBeNull();
    expect(result.needsAttention).toBeNull();
    expect(result.dailySummary.myActions).toBe(4);
    expect(result.divisions).toHaveLength(1);
    expect(result.divisions[0]).toMatchObject({
      id: '3',
      code: 'GIS',
      name: 'GIS Division',
      peopleCount: 25,
      teamsCount: null,
      projectsCount: null,
      attendanceKpis: null,
    });
    expect(result.divisions[0].isActive).toBeUndefined();
    expect(result.divisions[0].taskKpis.total).toBeNull();
    expect(result.divisions[0].taskKpis.hold).toBeNull();
    expect(result.divisions[0].taskKpis.reopened).toBeNull();

    // Preserves legitimate zero values without converting to null
    getSpy.mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        asOf: '2026-12-14T19:00:00Z',
        period: 'today',
        fromDate: '2026-12-14',
        toDate: '2026-12-14',
        taskKpis: { total: 0, open: 0, closed: 0, hold: 0, reopened: 0, completionPercentage: 0 },
        dailySummary: { assignedToday: 0, dueToday: 0, myActions: 0 },
        divisions: [],
      },
    });
    const zeroResult = await dashboardRepository.getHomeDashboard('today', undefined, { divisionId: null });
    expect(zeroResult.taskSummary.total).toBe(0);
    expect(zeroResult.taskSummary.open).toBe(0);
    expect(zeroResult.dailySummary.myActions).toBe(0);
    expect(zeroResult.needsAttention).toBeNull();
  });

  it('HomeScreen distinguishes unavailable needsAttention (null) from genuinely empty ([]) and handles retained unsupported filters', async () => {
    resetHookSlots();
    const en = require('@/i18n/en.json');
    const useDashboardHooks = require('@/features/dashboard/hooks/useDashboard');
    const { useDashboardFilterStore } = require('@/features/dashboard/stores/dashboardFilter.store');
    const { useSessionStore } = require('@/engines/session/session.service');
    const tasksHooks = require('@/features/tasks/hooks/useTasks');
    const { EmptyState } = require('@/design-system/components/EmptyState');
    const { HomeScreen } = require('@/features/dashboard/screens/HomeScreen');

    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: '1',
      user: {
        id: '10',
        name: 'Test Employee',
        employeeCode: 'EMP010',
        role: 'EMPLOYEE',
        roleId: 2,
        organisationId: '1',
        organisationName: 'SCIPL',
        mobile: '9999999999',
        permissions: ['dashboard.view'],
      },
    });

    // Retain unsupported filters (departmentId, teamId, projectId) in shared filter store
    useDashboardFilterStore.setState({
      period: 'week',
      divisionId: '3',
      departmentId: '99',
      teamId: '88',
      projectId: '77',
    });

    const getHomeSpy = jest
      .spyOn(dashboardRepository, 'getHomeDashboard')
      .mockResolvedValue({
        asOfUtc: '2026-12-14T19:00:00Z',
        period: 'week',
        taskSummary: {
          total: 0,
          open: 0,
          closed: 0,
          hold: null,
          reopened: null,
          completionPercentage: 0,
        },
        attendanceSummary: null,
        dailySummary: { assignedToday: 0, dueToday: 0, myActions: 0 },
        divisions: [],
        departments: [],
        teams: null,
        projects: null,
        people: null,
        needsAttention: null,
      });

    // Verify useDashboardHomeQuery strips unsupported departmentId/teamId/projectId before calling repository
    const useQueryMock = jest.fn().mockImplementation((opts: { queryFn: () => Promise<unknown> }) => {
      void opts.queryFn();
      return { data: undefined, isLoading: false, isError: false, error: null, refetch: jest.fn() };
    });
    const tanstack = require('@tanstack/react-query');
    const useQuerySpy = jest.spyOn(tanstack, 'useQuery').mockImplementation(useQueryMock);

    useDashboardHooks.useDashboardHomeQuery('week', {
      divisionId: '3',
      departmentId: '99',
      teamId: '88',
      projectId: '77',
    } as Record<string, unknown>);

    expect(getHomeSpy).toHaveBeenCalledWith('week', undefined, { divisionId: '3' });
    useQuerySpy.mockRestore();

    const makeHomeData = (needsAttention: unknown[] | null) => ({
      asOf: '2026-12-14T19:00:00Z',
      period: 'week',
      fromDate: '2026-12-08',
      toDate: '2026-12-14',
      taskSummary: {
        total: 0,
        open: 0,
        closed: 0,
        hold: null,
        reopened: null,
        completionPercentage: 0,
      },
      attendanceSummary: null,
      dailySummary: { assignedToday: 0, dueToday: 0, myActions: 0 },
      divisions: [],
      departments: [],
      teams: null,
      projects: null,
      people: null,
      needsAttention,
    });

    const homeQuerySpy = jest.spyOn(useDashboardHooks, 'useDashboardHomeQuery').mockReturnValue({
      data: makeHomeData(null),
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    });
    const insightsSpy = jest.spyOn(useDashboardHooks, 'useDashboardInsightsQuery').mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });
    const reviewQueueSpy = jest.spyOn(tasksHooks, 'useReviewQueueSummaryQuery').mockReturnValue({
      data: undefined,
    });

    const collectElements = (node: unknown, out: Array<{ type: unknown; props: Record<string, unknown> }> = []) => {
      if (!node || typeof node !== 'object') return out;
      if (Array.isArray(node)) {
        node.forEach((child) => collectElements(child, out));
        return out;
      }
      const el = node as { type?: unknown; props?: Record<string, unknown> };
      if (el.props) {
        out.push({ type: el.type, props: el.props });
        if (el.props.children) {
          collectElements(el.props.children, out);
        }
      }
      return out;
    };

    const collectText = (node: unknown): string => {
      if (typeof node === 'string' || typeof node === 'number') return String(node);
      if (Array.isArray(node)) return node.map(collectText).join(' ');
      if (node && typeof node === 'object') {
        const el = node as { props?: Record<string, unknown> };
        return el.props?.children ? collectText(el.props.children) : '';
      }
      return '';
    };

    const props = {
      onNavigateAssign: jest.fn(),
      onNavigateTasks: jest.fn(),
      onSelectTask: jest.fn(),
      onSelectDivision: jest.fn(),
      onNavigateAttendance: jest.fn(),
    };

    // 1. needsAttention === null -> unavailable state, NOT "All caught up", plus unsupported filter notice
    const treeNull = HomeScreen(props);
    const elementsNull = collectElements(treeNull);
    const emptyStatesNull = elementsNull.filter((e) => e.type === EmptyState);
    expect(emptyStatesNull.some((e) => e.props.title === en.home.needsAttentionUnavailableTitle)).toBe(true);
    expect(emptyStatesNull.some((e) => e.props.title === en.home.allCaughtUpTitle)).toBe(false);
    expect(collectText(treeNull)).toContain(en.home.unsupportedFiltersNotice);

    // 2. needsAttention === [] -> genuinely empty -> "All caught up"
    resetHookSlots();
    homeQuerySpy.mockReturnValue({
      data: makeHomeData([]),
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    });
    const treeEmpty = HomeScreen(props);
    const emptyStatesEmpty = collectElements(treeEmpty).filter((e) => e.type === EmptyState);
    expect(emptyStatesEmpty.some((e) => e.props.title === en.home.allCaughtUpTitle)).toBe(true);
    expect(emptyStatesEmpty.some((e) => e.props.title === en.home.needsAttentionUnavailableTitle)).toBe(false);

    homeQuerySpy.mockRestore();
    insightsSpy.mockRestore();
    reviewQueueSpy.mockRestore();
    getHomeSpy.mockRestore();
  });

  describe('Login Commit Boundary Corrections', () => {
    const makeProfile = (accountId: string) => ({
      accountId,
      employeeId: `emp-${accountId}`,
      organisationId: 'org-1',
      displayName: `User ${accountId}`,
      phone: '9822012345',
      permissionVersion: 'v1',
      roleAssignments: [],
      memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
      effectiveCapabilities: [],
    });

    it('1. Cancellation while reading native app-lock preference never persists credentials or sets Axios token', async () => {
      const { secureStorage } = require('@/core/storage/secureStorage');
      await useSessionStore.getState().signOut();
      await secureStorage.clearCredentials();
      await secureStorage.markLoggedOut();

      let resolveAppLock!: (val: boolean) => void;
      const appLockSpy = jest.spyOn(secureStorage, 'isAppLockEnabled').mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveAppLock = resolve;
          })
      );
      const setTokenSpy = jest.spyOn(apiClient, 'setToken');

      let shouldCommit = true;
      const p = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-applock-cancel', refreshToken: 'rt-applock-cancel' },
          makeProfile('acc-applock'),
          () => shouldCommit
        );

      await new Promise((r) => setTimeout(r, 15));
      shouldCommit = false;
      resolveAppLock(true);

      expect(await p).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(setTokenSpy).not.toHaveBeenCalledWith('tok-applock-cancel');
      expect(await secureStorage.getAccessToken()).toBeNull();
      expect(await secureStorage.getRefreshToken()).toBeNull();
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

      appLockSpy.mockRestore();
      setTokenSpy.mockRestore();
    });

    it('2. Cancellation while clearing logout marker rolls back persisted credentials and blocks Axios exposure', async () => {
      const { secureStorage } = require('@/core/storage/secureStorage');
      await useSessionStore.getState().signOut();
      await secureStorage.clearCredentials();

      const origClearMarker = secureStorage.clearLogoutMarker.bind(secureStorage);
      let resolveClearMarker!: () => void;
      const clearMarkerSpy = jest.spyOn(secureStorage, 'clearLogoutMarker').mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveClearMarker = () => {
              void origClearMarker().then(resolve);
            };
          })
      );
      const setTokenSpy = jest.spyOn(apiClient, 'setToken');

      let shouldCommit = true;
      const p = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-marker-cancel', refreshToken: 'rt-marker-cancel' },
          makeProfile('acc-marker'),
          () => shouldCommit
        );

      await new Promise((r) => setTimeout(r, 15));
      shouldCommit = false;
      resolveClearMarker();

      expect(await p).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(setTokenSpy).not.toHaveBeenCalledWith('tok-marker-cancel');
      expect(await secureStorage.getAccessToken()).toBeNull();
      expect(await secureStorage.getRefreshToken()).toBeNull();
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

      clearMarkerSpy.mockRestore();
      setTokenSpy.mockRestore();
    });

    it('3 & 4. Login A starts persistence, Login B supersedes A and B is cancelled before persistence -> A does not survive and cannot restore on restart', async () => {
      const { secureStorage } = require('@/core/storage/secureStorage');
      await useSessionStore.getState().signOut();
      await secureStorage.clearCredentials();

      const origClearMarker = secureStorage.clearLogoutMarker.bind(secureStorage);
      let resolveClearMarkerA!: () => void;
      const clearMarkerSpy = jest.spyOn(secureStorage, 'clearLogoutMarker').mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveClearMarkerA = () => {
              void origClearMarker().then(resolve);
            };
          })
      );

      // Login A starts persistence and pauses at clearLogoutMarker
      const pA = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-A-superseded', refreshToken: 'rt-A-superseded' },
          makeProfile('acc-A')
        );

      await new Promise((r) => setTimeout(r, 15));

      // Login B supersedes A (bumping sessionGeneration) and is cancelled before persistence
      let shouldCommitB = true;
      let resolveAppLockB!: (val: boolean) => void;
      const appLockSpy = jest.spyOn(secureStorage, 'isAppLockEnabled').mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveAppLockB = resolve;
          })
      );
      const pB = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-B-cancelled', refreshToken: 'rt-B-cancelled' },
          makeProfile('acc-B'),
          () => shouldCommitB
        );

      await new Promise((r) => setTimeout(r, 15));
      shouldCommitB = false;
      resolveAppLockB(false);
      resolveClearMarkerA();

      expect(await pA).toBe(false);
      expect(await pB).toBe(false);
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(await secureStorage.getAccessToken()).toBeNull();
      expect(await secureStorage.getRefreshToken()).toBeNull();
      expect(await secureStorage.isMarkedLoggedOut()).toBe(true);

      // Simulate app restart: restoreSession must NOT restore cancelled Login A
      await useSessionStore.getState().restoreSession();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().accountId).toBe('');

      clearMarkerSpy.mockRestore();
      appLockSpy.mockRestore();
    });

    it('5. Rollback of superseded Login A never deletes credentials belonging to a newer successful Login B', async () => {
      const { secureStorage } = require('@/core/storage/secureStorage');
      await useSessionStore.getState().signOut();
      await secureStorage.clearCredentials();

      const origClearMarker = secureStorage.clearLogoutMarker.bind(secureStorage);
      let resolveClearMarkerA!: () => void;
      const clearMarkerSpy = jest.spyOn(secureStorage, 'clearLogoutMarker').mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            resolveClearMarkerA = () => {
              void origClearMarker().then(resolve);
            };
          })
      );

      const pA = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-A-loser', refreshToken: 'rt-A-loser' },
          makeProfile('acc-A-loser')
        );

      await new Promise((r) => setTimeout(r, 15));

      const pB = useSessionStore
        .getState()
        .activateSession(
          { accessToken: 'tok-B-winner', refreshToken: 'rt-B-winner' },
          makeProfile('acc-B-winner')
        );

      await new Promise((r) => setTimeout(r, 15));
      resolveClearMarkerA();

      expect(await pA).toBe(false);
      expect(await pB).toBe(true);
      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().accountId).toBe('acc-B-winner');
      expect(await secureStorage.getAccessToken()).toBe('tok-B-winner');
      expect(await secureStorage.getRefreshToken()).toBe('rt-B-winner');
      expect(await secureStorage.isMarkedLoggedOut()).toBe(false);

      clearMarkerSpy.mockRestore();
    });
  });
});
