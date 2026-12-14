import { Platform } from 'react-native';
import { secureStorage } from '@/core/storage/secureStorage';
import { i18n } from '@/i18n';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import { offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';
import { attachmentService } from '../attachments/attachment.service';
import { useSyncStore } from '../sync/sync.service';
import { enqueuePersistence } from './session.persistence';
import { SessionState } from './session.types';

let appLockMutationInFlight = false;

function isOwningSession(
  getSessionGeneration: () => number,
  getState: () => SessionState,
  startGen: number,
  startAccountId: string,
  requireRealSession: boolean
): boolean {
  const current = getState();
  return (
    getSessionGeneration() === startGen &&
    current.isAuthenticated &&
    Boolean(current.user) &&
    current.accountId === startAccountId &&
    (!requireRealSession || current.sessionSource === 'real')
  );
}

export async function runBiometricUnlock(
  promptMessage: string,
  getSessionGeneration: () => number,
  getState: () => SessionState,
  setState: (partial: Partial<SessionState>) => void
): Promise<{ success: boolean; error?: string }> {
  const initialState = getState();
  if (!initialState.isAuthenticated || !initialState.user) {
    return { success: false, error: 'No active authenticated session to unlock.' };
  }
  const startGen = getSessionGeneration();
  const startAccountId = initialState.user.accountId;
  const startLockInstanceId = initialState.lockInstanceId;

  const isAvailable = await biometricAdapter.isAvailable();
  if (!isAvailable) {
    return {
      success: false,
      error: 'Biometric authentication is unavailable or not enrolled on this device.',
    };
  }

  const result = await biometricAdapter.authenticate(promptMessage);
  const currentState = getState();
  if (
    getSessionGeneration() !== startGen ||
    !currentState.isAuthenticated ||
    !currentState.user ||
    currentState.user.accountId !== startAccountId ||
    currentState.lockInstanceId !== startLockInstanceId
  ) {
    return { success: false, error: 'Session or lock state changed during authentication.' };
  }
  if (!result.success) {
    return { success: false, error: result.error || 'Biometric authentication failed.' };
  }

  if (currentState.isLocked) {
    setState({ isLocked: false });
    if (offlineDbAdapter.isNativeAvailable()) {
      try {
        await useSyncStore
          .getState()
          .restoreFromOfflineDb(currentState.accountId, currentState.organisationId);
        await attachmentService.cleanupAbandonedFiles();
      } catch {
        // Preserve unrecovered attachments if offline DB recovery fails
      }
    }
  }
  return { success: true };
}

export async function runEnableAppLockWithAuth(
  promptMessage: string,
  getSessionGeneration: () => number,
  getState: () => SessionState,
  setState: (partial: Partial<SessionState>) => void
): Promise<{ success: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    return { success: false, error: i18n.t('errors.appLockWebUnsupported') };
  }
  if (appLockMutationInFlight) {
    return { success: false, error: i18n.t('errors.appLockOperationInProgress') };
  }

  const initialState = getState();
  if (!initialState.isAuthenticated || !initialState.user || initialState.sessionSource !== 'real') {
    return { success: false, error: i18n.t('errors.appLockRealSessionRequired') };
  }

  const startGen = getSessionGeneration();
  const startAccountId = initialState.accountId;
  appLockMutationInFlight = true;

  try {
    const capabilities = await biometricAdapter.getSecurityCapabilities();
    if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, true)) {
      return { success: false, error: i18n.t('errors.sessionExpired') };
    }
    if (!capabilities.canEnrollAppLock) {
      return {
        success: false,
        error: capabilities.enrollmentInvalidated
          ? i18n.t('errors.appLockInvalidated')
          : i18n.t('errors.appLockUnavailable'),
      };
    }

    const enrollResult = await biometricAdapter.enrollBiometricGate();
    if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, true)) {
      return { success: false, error: i18n.t('errors.sessionExpired') };
    }
    if (!enrollResult.success) {
      return {
        success: false,
        error: enrollResult.error || i18n.t('onboarding.securityEnrollFailed'),
      };
    }

    const authResult = await biometricAdapter.authenticate(
      promptMessage || i18n.t('onboarding.securityPrompt')
    );
    if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, true)) {
      return { success: false, error: i18n.t('errors.sessionExpired') };
    }
    if (!authResult.success) {
      return {
        success: false,
        error: authResult.error || i18n.t('onboarding.securityVerifyFailed'),
      };
    }

    return await enqueuePersistence(async () => {
      if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, true)) {
        return { success: false, error: i18n.t('errors.sessionExpired') };
      }
      try {
        await secureStorage.setAppLockEnabled(true, startAccountId);
      } catch {
        return { success: false, error: i18n.t('errors.appLockStorageFailed') };
      }
      if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, true)) {
        return { success: false, error: i18n.t('errors.sessionExpired') };
      }
      setState({ appLockEnabled: true });
      return { success: true };
    });
  } finally {
    appLockMutationInFlight = false;
  }
}

export async function runDisableAppLock(
  getSessionGeneration: () => number,
  getState: () => SessionState,
  setState: (partial: Partial<SessionState>) => void
): Promise<{ success: boolean; error?: string }> {
  if (Platform.OS === 'web') {
    setState({ appLockEnabled: false, isLocked: false });
    return { success: true };
  }
  if (appLockMutationInFlight) {
    return { success: false, error: i18n.t('errors.appLockOperationInProgress') };
  }

  const initialState = getState();
  if (!initialState.isAuthenticated || !initialState.user || !initialState.accountId) {
    return { success: false, error: i18n.t('errors.sessionExpired') };
  }

  const startGen = getSessionGeneration();
  const startAccountId = initialState.accountId;
  const isRealSession = initialState.sessionSource === 'real';
  appLockMutationInFlight = true;

  try {
    return await enqueuePersistence(async () => {
      if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, false)) {
        return { success: false, error: i18n.t('errors.sessionExpired') };
      }
      if (isRealSession) {
        try {
          await secureStorage.setAppLockEnabled(false, startAccountId);
        } catch {
          return { success: false, error: i18n.t('errors.appLockStorageFailed') };
        }
        if (!isOwningSession(getSessionGeneration, getState, startGen, startAccountId, false)) {
          return { success: false, error: i18n.t('errors.sessionExpired') };
        }
      }
      setState({ appLockEnabled: false, isLocked: false });
      return { success: true };
    });
  } finally {
    appLockMutationInFlight = false;
  }
}
