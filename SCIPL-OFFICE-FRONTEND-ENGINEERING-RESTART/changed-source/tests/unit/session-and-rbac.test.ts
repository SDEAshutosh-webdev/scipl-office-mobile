import { apiClient } from '@/core/api/client';
import { AppError } from '@/core/errors/AppError';
import { queryClient } from '@/core/query/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { canAccessResource, hasAnyCapability } from '@/core/auth/authorization';
import { validateUnifiedUserProfile } from '@/contracts/unifiedProfile';
import { useSessionStore } from '@/engines/session/session.service';
import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';

const makeProfile = (overrides?: Partial<UnifiedUserProfile>): UnifiedUserProfile => ({
  accountId: 'acc-1',
  employeeId: 'emp-1',
  organisationId: 'org-1',
  displayName: 'Test User',
  designation: 'Manager',
  phone: '9822012345',
  permissionVersion: 'v1',
  roleAssignments: [
    {
      roleId: 'r-1',
      roleCode: 'DIV_LEAD',
      scopeType: 'division',
      scopeId: 'div-1',
      capabilities: ['tasks.view', 'divisions.view', 'finance.view'],
    },
  ],
  memberships: {
    organisationId: 'org-1',
    divisionIds: ['div-1'],
    teamIds: ['team-1'],
    projectIds: ['proj-1'],
  },
  effectiveCapabilities: ['tasks.view', 'divisions.view', 'finance.view'],
  ...overrides,
});

describe('Session Restoration, Scoped RBAC & Query Retry Isolation', () => {
  afterEach(async () => {
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('validates UnifiedUserProfile schema and rejects cross-organisation membership mismatch', () => {
    expect(() =>
      validateUnifiedUserProfile(
        makeProfile({
          memberships: {
            organisationId: 'org-other',
            divisionIds: ['div-1'],
            teamIds: [],
            projectIds: [],
          },
        })
      )
    ).toThrow(/organisationId/i);
  });

  it('enforces scoped RBAC without leaking across organisations or divisions', () => {
    const assignments = makeProfile().roleAssignments;
    expect(hasAnyCapability(assignments, 'tasks.view', 'org-1')).toBe(true);
    expect(hasAnyCapability(assignments, 'tasks.view', null)).toBe(false);

    expect(
      canAccessResource(assignments, 'divisions.view', {
        activeOrganisationId: 'org-1',
        organisationId: 'org-1',
        scopeType: 'division',
        scopeId: 'div-1',
      })
    ).toBe(true);

    expect(
      canAccessResource(assignments, 'divisions.view', {
        activeOrganisationId: 'org-1',
        organisationId: 'org-1',
        scopeType: 'division',
        scopeId: 'div-2',
      })
    ).toBe(false);

    expect(
      canAccessResource(assignments, 'divisions.view', {
        activeOrganisationId: 'org-1',
        organisationId: 'org-2',
        scopeType: 'division',
        scopeId: 'div-1',
      })
    ).toBe(false);
  });

  it('fails closed in restoreSession when /me returns a mismatched identity', async () => {
    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'isAppLockEnabled').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getAccessToken').mockResolvedValue('real-access-token');
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('real-refresh-token');
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
      version: 2,
      accountId: 'acc-1',
      employeeId: 'emp-1',
      organisationId: 'org-1',
      displayName: 'Test User',
      source: 'real',
      roleAssignments: makeProfile().roleAssignments,
      memberships: makeProfile().memberships,
      effectiveCapabilities: ['tasks.view'],
      permissionVersion: 'v1',
    });
    const clearSpy = jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(apiClient, 'get').mockResolvedValue(
      makeProfile({ accountId: 'acc-attacker' })
    );

    const ok = await useSessionStore.getState().restoreSession();
    expect(ok).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(clearSpy).toHaveBeenCalled();
  });

  it('bumps permissionGeneration and removes queries when a capability is revoked via replaceProfile', async () => {
    jest.spyOn(secureStorage, 'markLoggedOut').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearCredentials').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveTokens').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'saveSessionData').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'clearLogoutMarker').mockResolvedValue(undefined);
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue(null);

    await useSessionStore
      .getState()
      .activateSession({ accessToken: 'real-at', refreshToken: 'real-rt', source: 'real' }, makeProfile());

    const genBefore = useSessionStore.getState().permissionGeneration;
    const removeSpy = jest.spyOn(queryClient, 'removeQueries');

    await useSessionStore.getState().replaceProfile(
      makeProfile({
        roleAssignments: [
          {
            roleId: 'r-1',
            roleCode: 'DIV_LEAD',
            scopeType: 'division',
            scopeId: 'div-1',
            capabilities: ['tasks.view'],
          },
        ],
        effectiveCapabilities: ['tasks.view'],
      })
    );

    expect(useSessionStore.getState().permissionGeneration).toBeGreaterThan(genBefore);
    expect(removeSpy).toHaveBeenCalled();
  });

  it('does not retry React Query on network/config/404/501 errors', () => {
    const retryFn = queryClient.getDefaultOptions().queries?.retry;
    expect(typeof retryFn).toBe('function');
    if (typeof retryFn === 'function') {
      expect(retryFn(0, new AppError({ title: 'Offline', status: 0 }))).toBe(false);
      expect(retryFn(0, new AppError({ title: 'Not Found', status: 404 }))).toBe(false);
      expect(retryFn(0, new AppError({ title: 'Not Implemented', status: 501 }))).toBe(false);
      expect(
        retryFn(0, new AppError({ title: 'Config', status: 500, detail: 'API_BASE_URL missing' }))
      ).toBe(false);
      expect(retryFn(0, new AppError({ title: 'Server', status: 503 }))).toBe(true);
    }
  });
});
