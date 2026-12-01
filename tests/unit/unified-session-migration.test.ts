import { useSessionStore, sessionService } from '@/engines/session/session.service';
import { validateUnifiedUserProfile } from '@/contracts/unifiedProfile';
import { canAccessResource, hasAnyCapability } from '@/core/auth/authorization';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { secureStorage } from '@/core/storage/secureStorage';
import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';

describe('Unified Session Architecture Migration (17 Mandatory Regressions)', () => {
  const originalUseMockApi = appConfig.useMockApi;

  beforeEach(async () => {
    (appConfig as { useMockApi: boolean }).useMockApi = true;
    await secureStorage.clearCredentials();
    await secureStorage.clearLogoutMarker();
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    (appConfig as { useMockApi: boolean }).useMockApi = originalUseMockApi;
  });

  it('1. MD login activates unified profile and navigates directly without workspace selection', async () => {
    const mdProfile = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_md', refreshToken: 'mock_ref_md', source: 'mock' },
      mdProfile
    );
    const state = useSessionStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.accountId).toBe('acc-md-01');
    expect(state.employeeId).toBe('emp-md-01');
    expect(state.organisationId).toBe('org-scipl');
    expect(state.canSee('admin.manage')).toBe(true);
    expect(state.canAccess('tasks.assign', 'division', 'div-b', 'org-scipl')).toBe(true);
  });

  it('2. Multi-role employee login preserves all simultaneous scoped roles', async () => {
    const multi = MOCK_PROFILES['acc-multi-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_multi', refreshToken: 'mock_ref_multi', source: 'mock' },
      multi
    );
    const state = useSessionStore.getState();
    expect(state.roleAssignments).toHaveLength(2);
    expect(state.canAccess('tasks.approve', 'division', 'div-b', 'org-scipl')).toBe(true);
    expect(state.canAccess('tasks.assign', 'team', 'team-1', 'org-scipl')).toBe(true);
  });

  it('3. Valid custom role (QUALITY_AUDITOR) is accepted and enforced', async () => {
    const custom = MOCK_PROFILES['acc-multi-01'];
    const validated = validateUnifiedUserProfile(custom);
    expect(validated.roleAssignments[0].roleCode).toBe('QUALITY_AUDITOR');
    expect(
      canAccessResource(validated.roleAssignments, 'tasks.approve', {
        activeOrganisationId: 'org-scipl',
        organisationId: 'org-scipl',
        scopeType: 'division',
        scopeId: 'div-b',
      })
    ).toBe(true);
  });

  it('4. Different permissions across different divisions and projects (Div A mgr + Proj B member)', async () => {
    const dm = MOCK_PROFILES['acc-dm-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_dm', refreshToken: 'mock_ref_dm', source: 'mock' },
      dm
    );
    const state = useSessionStore.getState();
    expect(state.canAccess('divisions.manage', 'division', 'div-a', 'org-scipl')).toBe(true);
    expect(state.canAccess('divisions.manage', 'division', 'div-b', 'org-scipl')).toBe(false);
    expect(state.canAccess('tasks.view', 'project', 'proj-b', 'org-scipl')).toBe(true);
    expect(state.canAccess('tasks.assign', 'project', 'proj-b', 'org-scipl')).toBe(false);
  });

  it('5. Incorrect target organisation is denied even for org-wide MD role', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    expect(
      canAccessResource(md.roleAssignments, 'tasks.assign', {
        activeOrganisationId: 'org-scipl',
        organisationId: 'org-other',
        scopeType: 'division',
        scopeId: 'div-a',
      })
    ).toBe(false);
  });

  it('6. Missing required resource scope is denied', async () => {
    const dm = MOCK_PROFILES['acc-dm-01'];
    expect(
      canAccessResource(dm.roleAssignments, 'divisions.manage', {
        activeOrganisationId: 'org-scipl',
        organisationId: 'org-scipl',
        scopeType: 'division',
        scopeId: null,
      })
    ).toBe(false);
    expect(
      canAccessResource(dm.roleAssignments, 'divisions.manage', {
        activeOrganisationId: 'org-scipl',
        organisationId: 'org-scipl',
      })
    ).toBe(false);
  });

  it('7. Invalid or malformed profile response is rejected and does not activate session', async () => {
    await expect(
      useSessionStore.getState().activateSession(
        { accessToken: 'mock_jwt', refreshToken: 'mock_ref', source: 'mock' },
        { accountId: '', employeeId: 'e1' } as never
      )
    ).rejects.toThrow();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('8. Failed profile request in real-mode restore fails closed', async () => {
    (appConfig as { useMockApi: boolean }).useMockApi = false;
    await secureStorage.saveTokens('real_jwt_1', 'real_ref_1');
    const profile = MOCK_PROFILES['acc-md-01'];
    await secureStorage.saveSessionData({
      accountId: profile.accountId,
      employeeId: profile.employeeId,
      organisationId: profile.organisationId,
      displayName: profile.displayName,
      source: 'real',
      roleAssignments: profile.roleAssignments,
      memberships: profile.memberships,
      effectiveCapabilities: profile.effectiveCapabilities,
      permissionVersion: profile.permissionVersion,
    });
    jest.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('Network error'));
    const restored = await useSessionStore.getState().restoreSession();
    expect(restored).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('9. Session restoration after simulated process restart', async () => {
    const dm = MOCK_PROFILES['acc-dm-01'];
    const now = Date.now();
    await useSessionStore.getState().activateSession(
      {
        accessToken: `mock_jwt_token_${dm.accountId}_${now}_exp_${now + 3600_000}_dm`,
        refreshToken: 'mock_ref_dm',
        source: 'mock',
      },
      dm
    );
    useSessionStore.setState({ isAuthenticated: false, user: null, profile: null, accountId: '' });
    const restored = await useSessionStore.getState().restoreSession();
    expect(restored).toBe(true);
    expect(useSessionStore.getState().accountId).toBe('acc-dm-01');
    expect(useSessionStore.getState().organisationId).toBe('org-scipl');
  });

  it('10. Biometric lock restoration and successful unlock', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(true);
    jest.spyOn(biometricAdapter, 'isAvailable').mockResolvedValueOnce(true);
    jest.spyOn(biometricAdapter, 'authenticate').mockResolvedValueOnce({ success: true });
    const res = await sessionService.authenticateAndUnlockWithBiometrics();
    expect(res.success).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(false);
  });

  it('11. Logout during profile activation fences stale activation', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    const p = useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );
    await useSessionStore.getState().signOut();
    await p;
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('12. Account replacement during an async operation fences old account', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    const emp = MOCK_PROFILES['acc-emp-01'];
    const p1 = useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );
    const p2 = useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_emp', refreshToken: 'mock_ref_emp', source: 'mock' },
      emp
    );
    await Promise.all([p1, p2]);
    expect(useSessionStore.getState().accountId).toBe('acc-emp-01');
  });

  it('13. Permission revocation bumps permissionGeneration and clears query cache', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_md', refreshToken: 'mock_ref_md', source: 'mock' },
      md
    );
    const prevGen = useSessionStore.getState().permissionGeneration;
    const clearSpy = jest.spyOn(queryClient, 'clear');
    useSessionStore.getState().bumpPermissionGeneration();
    expect(useSessionStore.getState().permissionGeneration).toBe(prevGen + 1);
    expect(clearSpy).toHaveBeenCalled();
  });

  it('14. hasAnyCapability denies when organisationId is missing', () => {
    const md = MOCK_PROFILES['acc-md-01'];
    expect(hasAnyCapability(md.roleAssignments, 'tasks.view', null)).toBe(false);
    expect(hasAnyCapability(md.roleAssignments, 'tasks.view', 'org-scipl')).toBe(true);
  });

  it('15. Secure-storage partial-write failure rolls back credentials', async () => {
    const clearSpy = jest.spyOn(secureStorage, 'clearCredentials');
    jest.spyOn(secureStorageAdapter, 'setItem').mockRejectedValueOnce(new Error('Disk full'));
    const md = MOCK_PROFILES['acc-md-01'];
    await expect(
      secureStorage.saveSessionData({
        accountId: md.accountId,
        employeeId: md.employeeId,
        organisationId: md.organisationId,
        displayName: md.displayName,
        source: 'mock',
        roleAssignments: md.roleAssignments,
        memberships: md.memberships,
        effectiveCapabilities: md.effectiveCapabilities,
        permissionVersion: md.permissionVersion,
      })
    ).rejects.toThrow('Disk full');
    expect(clearSpy).toHaveBeenCalled();
  });

  it('16. Release-mode rejects synthetic mock credentials', async () => {
    (appConfig as { useMockApi: boolean }).useMockApi = false;
    const md = MOCK_PROFILES['acc-md-01'];
    await expect(
      useSessionStore.getState().activateSession(
        { accessToken: 'mock_jwt_token_md', refreshToken: 'mock_refresh_token_md', source: 'mock' },
        md
      )
    ).rejects.toThrow('Synthetic mock credentials are rejected in real/release mode.');
  });

  it('17. Legacy v1 stored session data returns null without crashing', async () => {
    await secureStorageAdapter.setItem('scipl_user_session', JSON.stringify({ userId: 'u1', name: 'Legacy' }));
    const data = await secureStorage.getSessionData();
    expect(data).toBeNull();
  });
});
