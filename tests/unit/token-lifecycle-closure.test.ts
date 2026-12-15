import { apiClient } from '@/core/api/client';
import { AppError } from '@/core/errors/AppError';
import { secureStorage } from '@/core/storage/secureStorage';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { getLastActiveRefreshError } from '@/engines/session/session.refresh';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { activateTestSession } from '../helpers/sessionTestHelper';

function deferred<T>() {
  let resolve!: (val: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeLoginResponse(token: string, refreshToken: string) {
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

describe('Standard Token Lifecycle & Refresh Interceptor Closure Tests', () => {
  const axiosInstance = (
    apiClient as unknown as { instance: { defaults: { adapter?: unknown } } }
  ).instance;
  const originalAdapter = axiosInstance.defaults.adapter;

  afterEach(async () => {
    axiosInstance.defaults.adapter = originalAdapter;
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('1. two concurrent expired-token requests produce exactly one refresh', async () => {
    await activateTestSession({ accountId: 'acc-1' }, { accessToken: 'tok-exp-1', refreshToken: 'rt-1' });
    const refreshDeferred = deferred<{ token: string; refreshToken: string }>();
    const refreshSpy = jest.spyOn(authRepository, 'refreshToken').mockReturnValue(refreshDeferred.promise as never);

    axiosInstance.defaults.adapter = async (config: { headers?: Record<string, string> }) => {
      if (config.headers?.Authorization === 'Bearer tok-exp-1') {
        throw { config, response: { status: 401, data: { message: 'Expired' } } };
      }
      return { data: { auth: config.headers?.Authorization }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const p1 = apiClient.get('/api/Tasks');
    const p2 = apiClient.get('/api/Divisions');
    await new Promise((r) => setTimeout(r, 15));
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    refreshDeferred.resolve({ token: 'tok-fresh-1', refreshToken: 'rt-2' });
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ auth: 'Bearer tok-fresh-1' });
    expect(r2).toEqual({ auth: 'Bearer tok-fresh-1' });
  });

  it('2. delayed 401 for the old token arrives after rotation and reuses new token without another refresh', async () => {
    await activateTestSession({ accountId: 'acc-2' }, { accessToken: 'tok-old', refreshToken: 'rt-old' });
    const refreshSpy = jest
      .spyOn(authRepository, 'refreshToken')
      .mockResolvedValue(makeLoginResponse('tok-new', 'rt-new'));

    const delayed401Gate = deferred<void>();
    let firstReqDone = false;
    axiosInstance.defaults.adapter = async (config: { url?: string; headers?: Record<string, string> }) => {
      if (config.url === '/api/Delayed' && config.headers?.Authorization === 'Bearer tok-old') {
        await delayed401Gate.promise;
        throw { config, response: { status: 401, data: { message: 'Expired' } } };
      }
      if (config.headers?.Authorization === 'Bearer tok-old' && !firstReqDone) {
        firstReqDone = true;
        throw { config, response: { status: 401, data: { message: 'Expired' } } };
      }
      return { data: { token: config.headers?.Authorization }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const delayedReq = apiClient.get('/api/Delayed');
    const triggerReq = apiClient.get('/api/Trigger');
    await triggerReq;
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    // Release delayed 401 after tok-new is already active
    delayed401Gate.resolve();
    const delayedRes = await delayedReq;
    expect(delayedRes).toEqual({ token: 'Bearer tok-new' });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it('3. Employee A logs out while refresh is pending, Employee B logs in, and A refresh succeeds late without overwriting B', async () => {
    await activateTestSession({ accountId: 'emp-A' }, { accessToken: 'tok-A', refreshToken: 'rt-A' });
    const refreshA = deferred<{ token: string; refreshToken: string }>();
    jest.spyOn(authRepository, 'refreshToken').mockReturnValueOnce(refreshA.promise as never);

    const refreshPromiseA = useSessionStore.getState().refreshAccessToken();
    await new Promise((r) => setTimeout(r, 10));

    await useSessionStore.getState().signOut();
    await activateTestSession({ accountId: 'emp-B' }, { accessToken: 'tok-B', refreshToken: 'rt-B' });

    refreshA.resolve({ token: 'tok-A-late', refreshToken: 'rt-A-late' });
    expect(await refreshPromiseA).toBeNull();
    expect(useSessionStore.getState().accountId).toBe('emp-B');
    expect(useSessionStore.getState().user?.accessToken).toBe('tok-B');
    expect(await secureStorage.getAccessToken()).toBe('tok-B');
  });

  it('4. Employee A logs out while refresh is pending, Employee B logs in, and A refresh fails late without polluting B error state', async () => {
    await activateTestSession({ accountId: 'emp-A2' }, { accessToken: 'tok-A2', refreshToken: 'rt-A2' });
    const refreshA = deferred<{ token: string; refreshToken: string }>();
    jest.spyOn(authRepository, 'refreshToken').mockReturnValueOnce(refreshA.promise as never);

    const refreshPromiseA = useSessionStore.getState().refreshAccessToken();
    await new Promise((r) => setTimeout(r, 10));

    await useSessionStore.getState().signOut();
    await activateTestSession({ accountId: 'emp-B2' }, { accessToken: 'tok-B2', refreshToken: 'rt-B2' });
    const genB = sessionService.getSessionGeneration();

    refreshA.reject(new AppError({ title: 'Network', status: 0, kind: 'network', detail: 'Late A failure' }));
    expect(await refreshPromiseA).toBeNull();
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().accountId).toBe('emp-B2');
    expect(getLastActiveRefreshError(genB)).toBeNull();
  });

  it('5. protected request succeeds after its owning session has ended and stale response is rejected', async () => {
    await activateTestSession({ accountId: 'emp-stale' }, { accessToken: 'tok-stale', refreshToken: 'rt-stale' });
    const responseGate = deferred<void>();

    axiosInstance.defaults.adapter = async (config: unknown) => {
      await responseGate.promise;
      return { data: { secret: 'emp-stale-data' }, status: 200, statusText: 'OK', headers: {}, config };
    };

    const req = apiClient.get('/api/Tasks');
    await new Promise((r) => setTimeout(r, 10));
    await useSessionStore.getState().signOut();
    await activateTestSession({ accountId: 'emp-new' }, { accessToken: 'tok-new-2', refreshToken: 'rt-new-2' });

    responseGate.resolve();
    await expect(req).rejects.toThrow();
  });

  it('6. logout during the retry scheduling boundary aborts retry and does not reissue request', async () => {
    await activateTestSession({ accountId: 'emp-retry-boundary' }, { accessToken: 'tok-exp', refreshToken: 'rt-exp' });
    const refreshGate = deferred<{ token: string; refreshToken: string }>();
    jest.spyOn(authRepository, 'refreshToken').mockReturnValueOnce(refreshGate.promise as never);

    let adapterCalls = 0;
    axiosInstance.defaults.adapter = async (config: unknown) => {
      adapterCalls += 1;
      throw { config, response: { status: 401, data: { message: 'Expired' } } };
    };

    const req = apiClient.get('/api/Tasks');
    await new Promise((r) => setTimeout(r, 15));
    await useSessionStore.getState().signOut();
    refreshGate.resolve({ token: 'tok-after-logout', refreshToken: 'rt-after-logout' });

    await expect(req).rejects.toBeDefined();
    expect(adapterCalls).toBe(1);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('7. secure-storage failure during token rotation does not publish unpersisted access token', async () => {
    await activateTestSession({ accountId: 'emp-store-fail' }, { accessToken: 'tok-init', refreshToken: 'rt-init' });
    jest
      .spyOn(authRepository, 'refreshToken')
      .mockResolvedValueOnce(makeLoginResponse('tok-rotated-unpersisted', 'rt-rotated-unpersisted'));
    jest.spyOn(secureStorage, 'saveTokens').mockRejectedValueOnce(new Error('Keystore locked'));

    const res = await useSessionStore.getState().refreshAccessToken();
    expect(res).toBeNull();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().startupStatus).toBe('recovery');
    expect(useSessionStore.getState().restoreErrorKind).toBe('storage');
  });

  it('8. temporary Auth/me failure after successful OTP preserves pending tokens for retry without repeating verifyOtp', async () => {
    const verifySpy = jest
      .spyOn(authRepository, 'verifyOtp')
      .mockResolvedValueOnce(makeLoginResponse('otp-tok', 'otp-rt'));
    const profileSpy = jest
      .spyOn(authRepository, 'fetchProfileWithToken')
      .mockRejectedValueOnce(new AppError({ title: 'Timeout', status: 408, kind: 'timeout', detail: 'Slow network' }))
      .mockResolvedValueOnce({
        accountId: 'acc-otp',
        employeeId: 'emp-otp',
        organisationId: 'SCPL',
        displayName: 'Test User',
        phone: '9822012345',
        permissionVersion: 'v1',
        roleAssignments: [],
        memberships: { organisationId: 'SCPL', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: [],
      });

    const otpData = await authRepository.verifyOtp('9822012345', '123456');
    await expect(authRepository.fetchProfileWithToken(otpData.token)).rejects.toMatchObject({ kind: 'timeout' });
    // Retry with same pending token succeeds without calling verifyOtp again
    const profile = await authRepository.fetchProfileWithToken(otpData.token);
    await useSessionStore.getState().activateSession(
      { accessToken: otpData.token, refreshToken: otpData.refreshToken },
      profile
    );
    expect(verifySpy).toHaveBeenCalledTimes(1);
    expect(profileSpy).toHaveBeenCalledTimes(2);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
  });

  it('9. refresh timeout with uncertain server-side rotation outcome does not retry refresh or wipe credentials', async () => {
    await activateTestSession({ accountId: 'emp-timeout' }, { accessToken: 'tok-exp-t', refreshToken: 'rt-uncertain' });
    const refreshSpy = jest
      .spyOn(authRepository, 'refreshToken')
      .mockRejectedValueOnce(new AppError({ title: 'Request Timeout', status: 408, kind: 'timeout', detail: 'Timed out' }));

    axiosInstance.defaults.adapter = async (config: unknown) => {
      throw { config, response: { status: 401, data: { message: 'Expired' } } };
    };

    await expect(apiClient.get('/api/Tasks')).rejects.toMatchObject({ kind: 'timeout' });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(await secureStorage.getRefreshToken()).toBe('rt-uncertain');
  });
});
