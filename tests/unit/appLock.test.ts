import { AppState } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { appLockService, AppLockService } from '@/engines/app-lock/appLock.service';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { biometricAdapter, NativeBiometricAdapter } from '@/native/adapters/biometric.adapter';

const VALID_USER = {
  userId: 'emp_1',
  name: 'Ashok Rao',
  phone: '+919822012345',
  accessToken: 'tok_valid',
  refreshToken: 'rt_valid',
};

const VALID_WORKSPACES = [
  {
    workspaceId: '1',
    roleCode: 'MD',
    roleLabel: 'Managing Director',
    scopeKind: 'Global' as const,
    permissionVersion: '1',
    capabilities: ['dashboard.read'],
    dashboardWidgets: [],
  },
];

describe('App Lock Engine & Native Biometric Adapter (Phase 4B Micro Patch)', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    await biometricAdapter.clearEnrollmentInvalidation();
    await useSessionStore.getState().setUserSession(VALID_USER, VALID_WORKSPACES);
    useSessionStore.setState({ appLockEnabled: true, isLocked: false });
  });

  it('removes direct unlockApp, sessionService.unlock, and applyVerifiedBiometricUnlock bypasses', async () => {
    expect((useSessionStore.getState() as unknown as Record<string, unknown>).unlockApp).toBeUndefined();
    expect((sessionService as unknown as Record<string, unknown>).unlock).toBeUndefined();
    expect(
      (sessionService as unknown as Record<string, unknown>).applyVerifiedBiometricUnlock
    ).toBeUndefined();

    useSessionStore.getState().lockApp();
    const state = useSessionStore.getState();
    expect(state.isLocked).toBe(true);
    expect(state.user?.userId).toBe(VALID_USER.userId);
    expect(sessionService.getSessionGeneration()).toBeGreaterThan(0);
    expect(state.lockInstanceId).toBeGreaterThan(0);

    // Even with valid session identifiers, failing native authentication keeps the app locked
    jest
      .spyOn(biometricAdapter, 'authenticate')
      .mockResolvedValueOnce({ success: false, error: 'Native auth failed' });
    expect(await appLockService.unlockWithBiometrics()).toBe(false);
    expect(useSessionStore.getState().isLocked).toBe(true);
  });

  it('prevents biometrics from unlocking or creating an unauthenticated session', async () => {
    await useSessionStore.getState().signOut();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);

    const authSpy = jest.spyOn(biometricAdapter, 'authenticate');
    const unlocked = await appLockService.unlockWithBiometrics();
    expect(unlocked).toBe(false);
    expect(authSpy).not.toHaveBeenCalled();
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('authenticates with genuine Keychain biometric prompt and unlocks', async () => {
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(true);

    const success = await appLockService.unlockWithBiometrics();
    expect(success).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(false);
  });

  it('deduplicates concurrent prompts and discards stale results after logout or new lock instance', async () => {
    useSessionStore.getState().lockApp();

    let resolvePrompt!: (val: { success: boolean }) => void;
    const authSpy = jest.spyOn(biometricAdapter, 'authenticate').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePrompt = resolve;
        })
    );

    const p1 = appLockService.unlockWithBiometrics();
    const p2 = appLockService.unlockWithBiometrics();
    await new Promise((r) => setTimeout(r, 10));
    expect(authSpy).toHaveBeenCalledTimes(1);

    await useSessionStore.getState().signOut();
    resolvePrompt({ success: true });

    expect(await p1).toBe(false);
    expect(await p2).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);

    // New lock instance while prompt is open also discards stale unlock
    await useSessionStore.getState().setUserSession(VALID_USER, VALID_WORKSPACES);
    useSessionStore.getState().lockApp();

    let resolvePrompt2!: (val: { success: boolean }) => void;
    authSpy.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePrompt2 = resolve;
        })
    );

    const pStaleLock = appLockService.unlockWithBiometrics();
    await new Promise((r) => setTimeout(r, 10));
    useSessionStore.getState().lockApp(); // bumps lockInstanceId

    resolvePrompt2({ success: true });
    expect(await pStaleLock).toBe(false);
    expect(useSessionStore.getState().isLocked).toBe(true);
  });

  it('separates enrollment from unlocking: never recreates missing gate on unlock and fails closed on marker read error', async () => {
    const adapter = new NativeBiometricAdapter();
    await Keychain.resetGenericPassword({ service: 'com.scipl.office.biometric.gate' });

    const setSpy = jest.spyOn(Keychain, 'setGenericPassword');
    const missingGateRes = await adapter.authenticate('Unlock');
    expect(missingGateRes.success).toBe(false);
    expect(missingGateRes.error).toContain('Fresh sign-in is required');
    expect(setSpy).not.toHaveBeenCalled();

    // Marker read failure must fail closed
    jest.spyOn(Keychain, 'hasGenericPassword').mockRejectedValueOnce(new Error('Keystore read error'));
    expect(await adapter.isAvailable()).toBe(false);
  });

  it('persists and verifies invalidation before deleting old gate, verifies marker deletion, and handles marker/storage failures', async () => {
    const adapter = new NativeBiometricAdapter();
    await adapter.enrollBiometricGate();

    const callOrder: string[] = [];
    const origSet = Keychain.setGenericPassword;
    const origReset = Keychain.resetGenericPassword;
    const setSpy = jest
      .spyOn(Keychain, 'setGenericPassword')
      .mockImplementation(async (u, p, opts) => {
        if (opts?.service === 'com.scipl.office.biometric.invalidated') {
          callOrder.push('persist_invalidated');
        }
        return origSet(u, p, opts);
      });
    const resetSpy = jest
      .spyOn(Keychain, 'resetGenericPassword')
      .mockImplementation(async (opts) => {
        if (opts?.service === 'com.scipl.office.biometric.gate') {
          callOrder.push('delete_old_gate');
        }
        return origReset(opts);
      });

    jest
      .spyOn(Keychain, 'getGenericPassword')
      .mockRejectedValueOnce({ code: Keychain.ERROR_CODE.AUTH_INVALIDATED });

    const invalidatedRes = await adapter.authenticate('Unlock');
    expect(invalidatedRes.success).toBe(false);
    expect(invalidatedRes.enrollmentInvalidated).toBe(true);
    expect(callOrder).toEqual(['persist_invalidated', 'delete_old_gate']);

    setSpy.mockRestore();
    resetSpy.mockRestore();

    // Marker deletion verification failure throws
    jest.spyOn(Keychain, 'hasGenericPassword').mockResolvedValueOnce(true);
    await expect(adapter.clearEnrollmentInvalidation()).rejects.toThrow(
      'Failed to verify deletion of biometric invalidation marker.'
    );

    // Marker-write failure + combined gate-delete failure stays fail-closed
    const freshAdapter = new NativeBiometricAdapter();
    await freshAdapter.enrollBiometricGate();
    jest
      .spyOn(Keychain, 'getGenericPassword')
      .mockRejectedValueOnce({ code: Keychain.ERROR_CODE.AUTH_INVALIDATED });
    jest.spyOn(Keychain, 'setGenericPassword').mockResolvedValueOnce(false);
    const combinedFail = await freshAdapter.authenticate('Unlock');
    expect(combinedFail.success).toBe(false);
    expect(combinedFail.enrollmentInvalidated).toBe(true);
    expect(combinedFail.error).toContain('Failed to persist biometric invalidation marker');
    expect(await freshAdapter.isAvailable()).toBe(false);

    // Carry-forward: native gate-deletion failure during re-enrollment preserves invalidation marker
    await Keychain.setGenericPassword('scipl_biometric_invalidated', '1', {
      service: 'com.scipl.office.biometric.invalidated',
    });
    const recoveryAdapter = new NativeBiometricAdapter();
    jest
      .spyOn(Keychain, 'hasGenericPassword')
      .mockResolvedValueOnce(true); // old gate still exists after resetGenericPassword
    const recoveryRes = await recoveryAdapter.enrollBiometricGate();
    expect(recoveryRes.success).toBe(false);
    expect(recoveryRes.error).toContain('Failed to verify removal of old biometric gate');
    expect(
      await Keychain.hasGenericPassword({ service: 'com.scipl.office.biometric.invalidated' })
    ).toBe(true);
  });

  it('handles unavailable hardware, unenrolled biometrics, cancellation, and lockout', async () => {
    const adapter = new NativeBiometricAdapter();
    await adapter.enrollBiometricGate();

    jest.spyOn(Keychain, 'getSupportedBiometryType').mockResolvedValueOnce(null);
    expect(await adapter.authenticate('Unlock')).toEqual({
      success: false,
      error: 'Biometric authentication is unavailable or not enrolled on this device.',
    });

    const errorCases: Array<{ code: string; expected: string }> = [
      { code: Keychain.ERROR_CODE.AUTH_CANCELED, expected: 'cancelled' },
      { code: Keychain.ERROR_CODE.BIOMETRIC_NOT_ENROLLED, expected: 'enrolled' },
      { code: Keychain.ERROR_CODE.BIOMETRIC_LOCKOUT, expected: 'temporarily locked' },
      { code: Keychain.ERROR_CODE.BIOMETRIC_LOCKOUT_PERMANENT, expected: 'passcode' },
    ];

    for (const tc of errorCases) {
      jest.spyOn(Keychain, 'getGenericPassword').mockRejectedValueOnce({ code: tc.code });
      const res = await adapter.authenticate('Unlock');
      expect(res.success).toBe(false);
      expect(res.error?.toLowerCase()).toContain(tc.expected);
    }
  });

  it('locks after configured background timeout using monotonic clock and locks immediately when timeout is 0', async () => {
    let listener!: (state: string) => void;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, cb) => {
      listener = cb as (state: string) => void;
      return { remove: jest.fn() };
    });

    const perfSpy = jest.spyOn(globalThis.performance, 'now');
    const service = new AppLockService();
    service.initialize(5000);

    // 1. Short background (< 5000ms) -> stays unlocked
    perfSpy.mockReturnValue(10_000);
    listener('background');
    perfSpy.mockReturnValue(12_000);
    listener('active');
    expect(useSessionStore.getState().isLocked).toBe(false);

    // 2. Long background (>= 5000ms) -> locks
    perfSpy.mockReturnValue(20_000);
    listener('background');
    perfSpy.mockReturnValue(26_000);
    listener('active');
    expect(useSessionStore.getState().isLocked).toBe(true);

    // Unlock via genuine biometric flow
    perfSpy.mockRestore();
    expect(await appLockService.unlockWithBiometrics()).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(false);

    // 3. Immediate lock when timeout is 0
    service.setLockTimeout(0);
    listener('background');
    expect(useSessionStore.getState().isLocked).toBe(true);
  });
});
