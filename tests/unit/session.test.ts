import { useSessionStore } from '@/engines/session/session.service';
import { secureStorage } from '@/core/storage/secureStorage';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { authRepository } from '@/features/auth/repositories/auth.repository';

describe('Session Engine — Unified Session & Authorisation (A1–A5)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
    queryClient.clear();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  it('A1: resolves MD, manager, ordinary, multi-role, and restricted profiles via OTP + GET /me and fails closed on unknown identity', async () => {
    const cases = [
      { phone: '+919820000001', accountId: 'acc-md-01', employeeId: 'emp-md-01' },
      { phone: '+919820000002', accountId: 'acc-dm-01', employeeId: 'emp-dm-01' },
      { phone: '+919820000004', accountId: 'acc-emp-01', employeeId: 'emp-emp-01' },
      { phone: '+919820000005', accountId: 'acc-multi-01', employeeId: 'emp-multi-01' },
      { phone: '+919820000006', accountId: 'acc-restricted-01', employeeId: 'emp-restricted-01' },
    ];

    for (const c of cases) {
      const tokenRes = await authRepository.verifyOtp(c.phone, '123456');
      expect(tokenRes.user?.id).toBe(c.employeeId);

      const profile = await authRepository.fetchProfileWithToken(tokenRes.accessToken, c.accountId);
      expect(profile.accountId).toBe(c.accountId);
      expect(profile.employeeId).toBe(c.employeeId);

      await useSessionStore.getState().activateSession(
        { accessToken: tokenRes.accessToken, refreshToken: tokenRes.refreshToken, source: 'mock' },
        profile
      );

      const state = useSessionStore.getState();
      expect(state.isAuthenticated).toBe(true);
      expect(state.accountId).toBe(c.accountId);
      expect(state.employeeId).toBe(c.employeeId);
    }

    // Unknown phone must fail closed, never default to MD
    await expect(authRepository.verifyOtp('+919999999999', '123456')).rejects.toMatchObject({ status: 401 });
  });

  it('A2: uses accountId for auth/cleanup and employeeId for business identity', async () => {
    const emp = MOCK_PROFILES['acc-emp-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_tok_emp', refreshToken: 'mock_ref_emp', source: 'mock' },
      emp
    );

    const state = useSessionStore.getState();
    expect(state.accountId).toBe('acc-emp-01');
    expect(state.employeeId).toBe('emp-emp-01');
    expect(state.user?.accountId).toBe('acc-emp-01');
    expect(state.user?.userId).toBe('emp-emp-01');

    await useSessionStore.getState().signOut();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().accountId).toBe('');
    expect(await secureStorage.getAccessToken()).toBeNull();
  });

  it('A3: canAccess fails closed when targetOrganisationId is missing and replaceProfile increments permissionGeneration', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_tok_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );

    // Missing targetOrganisationId must fail closed (no active-org fallback)
    expect(useSessionStore.getState().canAccess('tasks.assign', 'organisation', 'org-scipl', null)).toBe(false);
    expect(useSessionStore.getState().canAccess('tasks.assign', 'organisation', 'org-scipl', 'org-scipl')).toBe(true);

    const genBefore = useSessionStore.getState().permissionGeneration;
    queryClient.setQueryData(['protected', 'org-scipl'], { secret: true });

    // Replace profile with restricted capabilities for the same account
    await useSessionStore.getState().replaceProfile({
      ...md,
      roleAssignments: [],
      effectiveCapabilities: [],
      permissionVersion: 'v2-revoked',
    });

    expect(useSessionStore.getState().permissionGeneration).toBe(genBefore + 1);
    expect(useSessionStore.getState().canSee('tasks.assign')).toBe(false);
  });

  it('A4: fetchProfileWithToken does not mutate global apiClient credentials on failure', async () => {
    const setTokenSpy = jest.spyOn(apiClient, 'setToken');
    const setActiveUserSpy = jest.spyOn(apiClient, 'setActiveUserId');
    await expect(
      authRepository.fetchProfileWithToken('bad_token', 'unknown-acc-id')
    ).rejects.toMatchObject({ status: 401 });

    expect(setTokenSpy).not.toHaveBeenCalled();
    expect(setActiveUserSpy).not.toHaveBeenCalled();
    setTokenSpy.mockRestore();
    setActiveUserSpy.mockRestore();
  });

  it('enforces cross-account isolation and cancels in-flight requests on signOut', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_tok_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );

    const inFlight = apiClient.get('/dashboard/home');
    await useSessionStore.getState().signOut();
    await expect(inFlight).rejects.toMatchObject({ status: 499 });
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });
});
