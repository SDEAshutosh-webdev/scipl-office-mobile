import {
  appConfig,
  resolveDevMockLoginEnabled,
  resolveDevUiPreviewEnabled,
  resolveApiBaseUrl,
} from '@/core/config';
import { apiClient } from '@/core/api/client';
import { secureStorage, isSyntheticMockToken } from '@/core/storage/secureStorage';
import { useSessionStore } from '@/engines/session/session.service';
import { createDevMockLoginResult } from '@/features/auth/devMockLogin.dev';
import {
  canAccessRoute,
  resolveDockNavigation,
} from '@/navigation/navigationRegistry';

describe('Development Login Isolation & Production Prohibition', () => {
  const originalEnableDevMock = appConfig.enableDevMockLogin;
  const originalPhone = appConfig.devMockLoginPhone;

  afterEach(async () => {
    appConfig.enableDevMockLogin = originalEnableDevMock;
    appConfig.devMockLoginPhone = originalPhone;
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('disables dev mock login and UI preview unconditionally in production (!__DEV__)', () => {
    expect(resolveDevMockLoginEnabled('true', false)).toBe(false);
    expect(resolveDevMockLoginEnabled('1', false)).toBe(false);
    expect(resolveDevUiPreviewEnabled('true', false)).toBe(false);
    expect(resolveDevUiPreviewEnabled('1', false)).toBe(false);
    expect(resolveApiBaseUrl('http://localhost:5000/api/v1', false)).toBe('');
  });

  it('requires explicit true/1 in __DEV__ for dev mock login and UI preview', () => {
    expect(resolveDevMockLoginEnabled('', true)).toBe(false);
    expect(resolveDevMockLoginEnabled('false', true)).toBe(false);
    expect(resolveDevMockLoginEnabled('true', true)).toBe(true);
    expect(resolveDevMockLoginEnabled('1', true)).toBe(true);

    expect(resolveDevUiPreviewEnabled('', true)).toBe(false);
    expect(resolveDevUiPreviewEnabled('false', true)).toBe(false);
    expect(resolveDevUiPreviewEnabled('true', true)).toBe(true);
  });

  it('rejects dev mock login when flag is disabled or phone does not match', () => {
    appConfig.enableDevMockLogin = false;
    expect(() => createDevMockLoginResult('9999999999')).toThrow(/disabled/i);

    appConfig.enableDevMockLogin = true;
    appConfig.devMockLoginPhone = '9999999999';
    expect(() => createDevMockLoginResult('8888888888')).toThrow(/Unsupported/i);
  });

  it('grants canonical plural capabilities that expose all authorised MD dock & route destinations', async () => {
    appConfig.enableDevMockLogin = true;
    appConfig.devMockLoginPhone = '9999999999';

    const result = createDevMockLoginResult('9999999999');
    expect(result.credentials.source).toBe('dev_mock');
    expect(result.credentials.accessToken).toBe('');
    expect(result.credentials.refreshToken).toBe('');

    await useSessionStore.getState().activateSession(result.credentials, result.profile);
    const state = useSessionStore.getState();

    expect(state.isAuthenticated).toBe(true);
    expect(state.sessionSource).toBe('dev_mock');

    const dock = resolveDockNavigation({
      isAuthenticated: state.isAuthenticated,
      organisationId: state.organisationId,
      canSee: state.canSee,
      canAccess: state.canAccess,
    });
    const authorisedIds = dock.allAuthorised.map((d) => d.id);
    expect(authorisedIds).toEqual(
      expect.arrayContaining([
        'HomeTab',
        'TasksTab',
        'AttendanceTab',
        'PeopleTab',
        'AlertsTab',
        'CompareTab',
        'TrendsTab',
        'ProfileTab',
      ])
    );

    const authSnap = {
      isAuthenticated: state.isAuthenticated,
      organisationId: state.organisationId,
      canSee: state.canSee,
      canAccess: state.canAccess,
    };
    expect(canAccessRoute('DivisionDetail', authSnap)).toBe(true);
    expect(canAccessRoute('AssignTask', authSnap)).toBe(true);
    expect(canAccessRoute('AdminMatrix', authSnap)).toBe(true);
    expect(canAccessRoute('RoleManagement', authSnap)).toBe(true);
  });

  it('never writes dev_mock sessions to secureStorage and never attaches dev tokens to apiClient', async () => {
    appConfig.enableDevMockLogin = true;
    appConfig.devMockLoginPhone = '9999999999';

    const saveTokensSpy = jest.spyOn(secureStorage, 'saveTokens');
    const clearCredsSpy = jest.spyOn(secureStorage, 'clearCredentials');
    const setTokenSpy = jest.spyOn(apiClient, 'setToken');
    const postSpy = jest.spyOn(apiClient, 'post');

    const result = createDevMockLoginResult('9999999999');
    await useSessionStore.getState().activateSession(result.credentials, result.profile);

    expect(saveTokensSpy).not.toHaveBeenCalled();
    expect(clearCredsSpy).not.toHaveBeenCalled();
    expect(setTokenSpy).toHaveBeenCalledWith(null);

    const refreshed = await useSessionStore.getState().refreshAccessToken();
    expect(refreshed).toBeNull();
    expect(postSpy).not.toHaveBeenCalled();

    await useSessionStore.getState().signOut();
    expect(clearCredsSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().sessionSource).toBeNull();
  });

  it('rejects synthetic mock and dev tokens in secureStorage and apiClient', async () => {
    expect(isSyntheticMockToken('mock_jwt_123')).toBe(true);
    expect(isSyntheticMockToken('dev_local_access_token_9999999999')).toBe(true);
    expect(isSyntheticMockToken('dev_mock_token')).toBe(true);
    expect(isSyntheticMockToken('eyJhbGciOiJIUzI1NiJ9.real.sig')).toBe(false);

    await expect(
      secureStorage.saveTokens('dev_local_access_token_9999999999', 'real_refresh')
    ).rejects.toThrow(/Synthetic mock tokens/i);
  });
});
