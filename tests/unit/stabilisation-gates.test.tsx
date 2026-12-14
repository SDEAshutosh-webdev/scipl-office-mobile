import React from 'react';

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

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, jest.fn()],
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useEffect: jest.fn(),
    useLayoutEffect: jest.fn(),
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useRef: (val: unknown) => ({ current: val }),
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { resolveApiBaseUrl } from '@/core/config';
import { AppError, getLocalizedErrorMessage } from '@/core/errors/AppError';
import { secureStorage } from '@/core/storage/secureStorage';
import { AppIcon, resolveIconComponent } from '@/design-system/primitives/AppIcon';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import { WebBiometricAdapter } from '@/native/adapters/biometric.adapter.web';
import { devicePermissionsAdapter } from '@/native/adapters/permissions.adapter';
import { appLockService } from '@/engines/app-lock/appLock.service';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { AccessSummaryStep } from '@/features/auth/components/AccessSummaryStep';
import { DevicePermissionsStep } from '@/features/auth/components/DevicePermissionsStep';
import { ProfileSettingsScreen } from '@/features/profile/screens/ProfileSettingsScreen';
import { shouldShowAppLockScreen } from '@/navigation/RootNavigator';
import { ROUTE_CAPABILITY_MATRIX } from '@/navigation/navigationRegistry';
import { activateTestSession } from '../helpers/sessionTestHelper';

function collectText(node: unknown): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (typeof node === 'object') {
    const el = node as { type?: unknown; props?: Record<string, unknown> };
    if (
      typeof el.type === 'function' &&
      !(el.type as { prototype?: { isReactComponent?: boolean } }).prototype?.isReactComponent
    ) {
      return collectText((el.type as (p: unknown) => unknown)(el.props ?? {}));
    }
    const label = typeof el.props?.label === 'string' ? `${el.props.label} ` : '';
    const children = el.props?.children ? collectText(el.props.children) : '';
    return `${label}${children}`;
  }
  return '';
}

function findNodeByTestId(node: unknown, testID: string): { props: Record<string, unknown> } | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findNodeByTestId(item, testID);
      if (found) return found;
    }
    return null;
  }
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (el.props?.testID === testID) {
    return { props: el.props };
  }
  if (
    typeof el.type === 'function' &&
    !(el.type as { prototype?: { isReactComponent?: boolean } }).prototype?.isReactComponent
  ) {
    return findNodeByTestId((el.type as (p: unknown) => unknown)(el.props ?? {}), testID);
  }
  if (el.props?.children) {
    return findNodeByTestId(el.props.children, testID);
  }
  return null;
}

describe('Stabilisation Gates S1–S5 Regression Suite', () => {
  afterEach(async () => {
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
  });

  it('S1: resolves single API_BASE_URL and blocks localhost/http in release builds', () => {
    const prevBase = process.env.API_BASE_URL;
    process.env.API_BASE_URL = 'http://localhost:5141';

    expect(resolveApiBaseUrl(undefined, true)).toBe('http://localhost:5141');
    expect(resolveApiBaseUrl('http://localhost:5141', true)).toBe('http://localhost:5141');
    expect(resolveApiBaseUrl('https://localhost:7178', false)).toBe('');
    expect(resolveApiBaseUrl('http://api.scipl.com', false)).toBe('');
    expect(resolveApiBaseUrl('https://api.scipl.com', false)).toBe('https://api.scipl.com');

    process.env.API_BASE_URL = prevBase;
  });

  it('S1: distinguishes TLS, config, network, and timeout errors in EN and MR', () => {
    const tlsErr = new AppError({ title: 'TLS', status: 0, kind: 'tls', detail: 'CERT_AUTHORITY_INVALID' });
    const cfgErr = new AppError({ title: 'Config', status: 500, kind: 'config', detail: 'API_BASE_URL missing' });
    const netErr = new AppError({ title: 'Net', status: 0, kind: 'network', detail: 'Network Error' });

    expect(getLocalizedErrorMessage(tlsErr, 'en')).toContain('HTTPS');
    expect(getLocalizedErrorMessage(tlsErr, 'mr')).toContain('HTTPS');
    expect(getLocalizedErrorMessage(cfgErr, 'en')).toContain('API endpoint');
    expect(getLocalizedErrorMessage(netErr, 'en')).toContain('Network connection');
  });

  it('S2: real login opens authorized app directly with app lock disabled by default', async () => {
    await secureStorage.clearAll();
    await useSessionStore.getState().activateSession(
      { accessToken: 'real-at', refreshToken: 'real-rt', source: 'real' },
      {
        accountId: 'acc-1',
        employeeId: 'emp-1',
        organisationId: 'org-1',
        displayName: 'Asha Kulkarni',
        designation: 'Project Engineer',
        phone: '9822012345',
        permissionVersion: 'v1',
        roleAssignments: [
          { roleId: 'EMPLOYEE', roleCode: 'EMPLOYEE', scopeType: 'organisation', scopeId: 'org-1', capabilities: ['tasks.view'] },
        ],
        memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['tasks.view'],
      }
    );

    const state = useSessionStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.onboardingStep).toBe('completed');
    expect(state.appLockEnabled).toBe(false);
    expect(state.isLocked).toBe(false);
  });

  it('S2: enabling app lock requires native authentication and persists per-account in Keychain', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;
    Platform.OS = 'android';

    await secureStorage.clearAll();
    await useSessionStore.getState().activateSession(
      { accessToken: 'real-at', refreshToken: 'real-rt', source: 'real' },
      {
        accountId: 'acc-lock-1',
        employeeId: 'emp-lock-1',
        organisationId: 'org-1',
        displayName: 'Asha Kulkarni',
        phone: '9822012345',
        permissionVersion: 'v1',
        roleAssignments: [
          { roleId: 'EMPLOYEE', roleCode: 'EMPLOYEE', scopeType: 'organisation', scopeId: 'org-1', capabilities: ['tasks.view'] },
        ],
        memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: ['tasks.view'],
      }
    );

    jest.spyOn(biometricAdapter, 'getSecurityCapabilities').mockResolvedValue({
      platform: 'android',
      biometryAvailable: true,
      biometryType: 'Biometrics',
      deviceCredentialAvailable: true,
      enrollmentInvalidated: false,
      canEnrollAppLock: true,
      webAuthnBackendSupported: false,
    });
    jest.spyOn(biometricAdapter, 'enrollBiometricGate').mockResolvedValue({ success: true });

    // Failed native auth must NOT enable app lock
    const authSpy = jest.spyOn(biometricAdapter, 'authenticate').mockResolvedValueOnce({
      success: false,
      error: 'Cancelled',
    });
    const failRes = await sessionService.enableAppLockWithAuth('Enable App Lock');
    expect(failRes.success).toBe(false);
    expect(useSessionStore.getState().appLockEnabled).toBe(false);
    expect(await secureStorage.isAppLockEnabled('acc-lock-1')).toBe(false);

    // Successful native auth enables and persists per-account
    authSpy.mockResolvedValueOnce({ success: true });
    const okRes = await sessionService.enableAppLockWithAuth('Enable App Lock');
    expect(okRes.success).toBe(true);
    expect(useSessionStore.getState().appLockEnabled).toBe(true);
    expect(await secureStorage.isAppLockEnabled('acc-lock-1')).toBe(true);
    expect(await secureStorage.isAppLockEnabled('acc-other')).toBe(false);

    Platform.OS = prevOs;
  });

  it('S2: disabled app lock never locks on lockApp() and web skips native app lock completely', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;

    // Native with appLockEnabled=false
    Platform.OS = 'android';
    await activateTestSession({ accountId: 'acc-nolock' });
    await useSessionStore.getState().disableAppLock();
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(false);

    // Web skips native app lock listeners, settings, and lockApp
    Platform.OS = 'web';
    const { AppState } = require('react-native');
    const addListenerSpy = jest.spyOn(AppState, 'addEventListener');
    addListenerSpy.mockClear();
    appLockService.initialize();
    expect(addListenerSpy).not.toHaveBeenCalled();

    expect(
      shouldShowAppLockScreen({
        platformOs: 'web',
        isAuthenticated: true,
        appLockEnabled: true,
        isLocked: true,
      })
    ).toBe(false);
    expect(
      shouldShowAppLockScreen({
        platformOs: 'android',
        isAuthenticated: true,
        appLockEnabled: false,
        isLocked: true,
      })
    ).toBe(false);
    expect(
      shouldShowAppLockScreen({
        platformOs: 'android',
        isAuthenticated: true,
        appLockEnabled: true,
        isLocked: true,
      })
    ).toBe(true);

    const webText = collectText(ProfileSettingsScreen({}));
    expect(webText).not.toContain('Lock App Now');
    expect(webText).not.toContain('Biometric App Lock');

    Platform.OS = prevOs;
  });

  it('S2: AccessSummaryStep displays actual user identity and handles restricted access', async () => {
    await useSessionStore.getState().activateSession(
      { accessToken: 'real-at', refreshToken: 'real-rt', source: 'real' },
      {
        accountId: 'acc-2',
        employeeId: 'emp-2',
        organisationId: 'org-2',
        displayName: 'Restricted User',
        phone: '9822000000',
        permissionVersion: 'v1',
        roleAssignments: [],
        memberships: { organisationId: 'org-2', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: [],
      }
    );

    const text = collectText(AccessSummaryStep({ onContinue: jest.fn(), onSignOut: jest.fn() }));
    expect(text).toContain('Restricted User');
    expect(text).toContain('Access Restricted');
  });

  it('S2: DevicePermissionsStep checks OS permissions and handles request', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;
    Platform.OS = 'android';
    const reqSpy = jest.spyOn(devicePermissionsAdapter, 'requestPermission').mockResolvedValue('granted');
    const tree = DevicePermissionsStep({ onContinue: jest.fn() });
    const allowCam = findNodeByTestId(tree, 'perm-allow-camera');
    expect(allowCam).toBeTruthy();
    await (allowCam!.props.onPress as () => Promise<void>)();
    expect(reqSpy).toHaveBeenCalledWith('camera');
    Platform.OS = prevOs;
  });

  it('S2: WebBiometricAdapter remains fail-closed and reports no WebAuthn backend', async () => {
    const webAdapter = new WebBiometricAdapter();
    expect(await webAdapter.isAvailable()).toBe(false);
    const caps = await webAdapter.getSecurityCapabilities();
    expect(caps.platform).toBe('web');
    expect(caps.canEnrollAppLock).toBe(false);
    expect(caps.webAuthnBackendSupported).toBe(false);
    expect((await webAdapter.authenticate('Unlock')).success).toBe(false);
  });

  it('S3: AppIcon resolves lucide SVG components and falls back safely', () => {
    expect(resolveIconComponent('Shield')).toBeDefined();
    expect(resolveIconComponent('shield')).toBe(resolveIconComponent('Shield'));
    expect(resolveIconComponent('unknown-icon-xyz')).toBe(resolveIconComponent('Circle'));
    const iconEl = AppIcon({ name: 'Lock', size: 24 });
    expect(iconEl).toBeTruthy();
  });

  it('S4: ProfileSettingsScreen uses real user info without hardcoded MD or head office fallbacks', async () => {
    await activateTestSession({
      displayName: 'Sneha Patil',
      designation: 'Senior Analyst',
      phone: '9811122233',
      organisationId: 'ORG-42',
    });

    const rendered = collectText(ProfileSettingsScreen({}));
    expect(rendered).toContain('Sneha Patil');
    expect(rendered).toContain('Senior Analyst');
    expect(rendered).not.toContain('SCIPL Head Office');
    expect(rendered).not.toContain('Managing Director');
    expect(ROUTE_CAPABILITY_MATRIX.HomeTab).toBeNull();
  });

  it('S4: ProfileSettingsScreen does not fabricate EMPLOYEE role when roleAssignments is empty', async () => {
    await activateTestSession({
      displayName: 'Roleless User',
      roleAssignments: [],
      effectiveCapabilities: [],
    });
    const rendered = collectText(ProfileSettingsScreen({}));
    expect(rendered).toContain('Roleless User');
    expect(rendered).not.toContain('EMPLOYEE');
    expect(rendered).toContain('Unavailable');
  });

  it('Gate G: rejects runtime mock session activation and preserves unauthenticated state', async () => {
    await expect(
      useSessionStore.getState().activateSession(
        { accessToken: '', refreshToken: '', source: 'dev_mock' as unknown as 'real' },
        {
          accountId: 'acc-mock',
          employeeId: 'emp-mock',
          organisationId: 'org-mock',
          displayName: 'Dev Mock User',
          phone: '9999999999',
          permissionVersion: 'v1',
          roleAssignments: [],
          memberships: { organisationId: 'org-mock', divisionIds: [], teamIds: [], projectIds: [] },
          effectiveCapabilities: [],
        }
      )
    ).rejects.toThrow();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(await secureStorage.isAppLockEnabled('acc-mock')).toBe(false);
  });

  it('Task 4: handles concurrent enrollment attempts and secure storage failures on enable/disable', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;
    Platform.OS = 'android';
    await secureStorage.clearAll();
    await activateTestSession({ accountId: 'acc-concurrent' });

    jest.spyOn(biometricAdapter, 'getSecurityCapabilities').mockResolvedValue({
      platform: 'android',
      biometryAvailable: true,
      biometryType: 'Biometrics',
      deviceCredentialAvailable: true,
      enrollmentInvalidated: false,
      canEnrollAppLock: true,
      webAuthnBackendSupported: false,
    });
    jest.spyOn(biometricAdapter, 'enrollBiometricGate').mockResolvedValue({ success: true });

    let resolveAuth!: (v: { success: boolean }) => void;
    jest.spyOn(biometricAdapter, 'authenticate').mockImplementationOnce(
      () => new Promise((resolve) => { resolveAuth = resolve; })
    );

    const p1 = sessionService.enableAppLockWithAuth('Enable');
    await new Promise((r) => setTimeout(r, 10));
    const p2 = sessionService.enableAppLockWithAuth('Enable');
    expect((await p2).success).toBe(false);
    resolveAuth({ success: true });
    expect((await p1).success).toBe(true);

    // Storage failure during disablement keeps appLockEnabled=true
    jest.spyOn(secureStorage, 'setAppLockEnabled').mockRejectedValueOnce(new Error('Keystore write failed'));
    const disableFail = await useSessionStore.getState().disableAppLock();
    expect(disableFail.success).toBe(false);
    expect(useSessionStore.getState().appLockEnabled).toBe(true);

    // Storage failure during enablement keeps appLockEnabled=false
    await useSessionStore.getState().disableAppLock();
    jest.spyOn(biometricAdapter, 'authenticate').mockResolvedValueOnce({ success: true });
    jest.spyOn(secureStorage, 'setAppLockEnabled').mockRejectedValueOnce(new Error('Keystore write failed'));
    const enableFail = await sessionService.enableAppLockWithAuth('Enable');
    expect(enableFail.success).toBe(false);
    expect(useSessionStore.getState().appLockEnabled).toBe(false);

    Platform.OS = prevOs;
  });

  it('Task 4: prevents stale enrollment/disablement from mutating state after logout or account switch', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;
    Platform.OS = 'android';
    await secureStorage.clearAll();
    await activateTestSession({ accountId: 'acc-A' });

    jest.spyOn(biometricAdapter, 'getSecurityCapabilities').mockResolvedValue({
      platform: 'android',
      biometryAvailable: true,
      biometryType: 'Biometrics',
      deviceCredentialAvailable: true,
      enrollmentInvalidated: false,
      canEnrollAppLock: true,
      webAuthnBackendSupported: false,
    });
    jest.spyOn(biometricAdapter, 'enrollBiometricGate').mockResolvedValue({ success: true });
    jest.spyOn(biometricAdapter, 'authenticate').mockResolvedValue({ success: true });

    // Logout during pending Keychain write
    let resolveWrite!: () => void;
    jest.spyOn(secureStorage, 'setAppLockEnabled').mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolveWrite = resolve; })
    );
    const pendingEnable = sessionService.enableAppLockWithAuth('Enable');
    await new Promise((r) => setTimeout(r, 20));
    const signOutPromise = useSessionStore.getState().signOut();
    await new Promise((r) => setTimeout(r, 10));
    resolveWrite();
    await signOutPromise;
    const enableAfterLogout = await pendingEnable;
    expect(enableAfterLogout.success).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(useSessionStore.getState().appLockEnabled).toBe(false);

    // Account switch during enrollment
    await activateTestSession({ accountId: 'acc-A2' });
    let resolveWrite2!: () => void;
    jest.spyOn(secureStorage, 'setAppLockEnabled').mockImplementationOnce(
      () => new Promise<void>((resolve) => { resolveWrite2 = resolve; })
    );
    const pendingSwitch = sessionService.enableAppLockWithAuth('Enable');
    await new Promise((r) => setTimeout(r, 20));
    const switchSessionPromise = useSessionStore.getState().activateSession(
      { accessToken: 'real-at-b2', refreshToken: 'real-rt-b2', source: 'real' },
      {
        accountId: 'acc-B2',
        employeeId: 'emp-B2',
        organisationId: 'org-1',
        displayName: 'Account B2',
        phone: '9822000002',
        permissionVersion: 'v1',
        roleAssignments: [],
        memberships: { organisationId: 'org-1', divisionIds: [], teamIds: [], projectIds: [] },
        effectiveCapabilities: [],
      }
    );
    await new Promise((r) => setTimeout(r, 10));
    resolveWrite2();
    await switchSessionPromise;
    const switchRes = await pendingSwitch;
    expect(switchRes.success).toBe(false);
    expect(useSessionStore.getState().accountId).toBe('acc-B2');
    expect(useSessionStore.getState().appLockEnabled).toBe(false);

    Platform.OS = prevOs;
  });

  it('Task 4: native cold-start restoration locks session when appLockEnabled is persisted true', async () => {
    const { Platform } = require('react-native');
    const prevOs = Platform.OS;
    Platform.OS = 'android';
    await secureStorage.clearAll();
    await activateTestSession({ accountId: 'acc-restore-lock' });
    await secureStorage.setAppLockEnabled(true, 'acc-restore-lock');

    const { authRepository } = require('@/features/auth/repositories/auth.repository');
    jest.spyOn(authRepository, 'fetchProfileWithToken').mockResolvedValueOnce({
      accountId: 'acc-restore-lock',
      employeeId: 'emp-md-01',
      organisationId: 'org-test-01',
      displayName: 'Test User',
      phone: '9999999999',
      permissionVersion: 'v1',
      roleAssignments: [],
      memberships: { organisationId: 'org-test-01', divisionIds: [], teamIds: [], projectIds: [] },
      effectiveCapabilities: [],
    });

    const restored = await useSessionStore.getState().restoreSession();
    expect(restored).toBe(true);
    expect(useSessionStore.getState().appLockEnabled).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(true);

    Platform.OS = prevOs;
  });
});
