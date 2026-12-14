import { AppState, AppStateStatus, Platform } from 'react-native';
import { sessionService, useSessionStore } from '../session/session.service';

export function getMonotonicNowMs(): number {
  if (
    typeof globalThis.performance !== 'undefined' &&
    typeof globalThis.performance.now === 'function'
  ) {
    return globalThis.performance.now();
  }
  return Date.now();
}

export class AppLockService {
  private lastBackgroundTimestamp: number | null = null;
  private backgroundSessionGeneration: number | null = null;
  private backgroundAccountId: string | null = null;
  private lockTimeoutMs: number = 2 * 60 * 1000; // 2 minutes inactivity default
  private isListenerActive: boolean = false;
  private unlockPromise: Promise<boolean> | null = null;
  private lastAuthError: string | null = null;

  public resetForSessionChange() {
    this.lastBackgroundTimestamp = null;
    this.backgroundSessionGeneration = null;
    this.backgroundAccountId = null;
    this.lastAuthError = null;
  }

  public initialize(timeoutMs?: number) {
    if (Platform.OS === 'web') {
      return;
    }

    if (timeoutMs !== undefined) {
      this.lockTimeoutMs = timeoutMs;
    }

    if (!this.isListenerActive) {
      AppState.addEventListener('change', this.handleAppStateChange);
      this.isListenerActive = true;
    }
  }

  public setLockTimeout(timeoutMs: number) {
    this.lockTimeoutMs = timeoutMs;
  }

  public getLockTimeout(): number {
    return this.lockTimeoutMs;
  }

  public getLastAuthError(): string | null {
    return this.lastAuthError;
  }

  private handleAppStateChange = (nextAppState: AppStateStatus) => {
    if (Platform.OS === 'web') {
      return;
    }
    const { isAuthenticated, user, isLocked, appLockEnabled, lockApp } =
      useSessionStore.getState();

    if (!isAuthenticated || !user || !appLockEnabled) {
      this.lastBackgroundTimestamp = null;
      this.backgroundSessionGeneration = null;
      this.backgroundAccountId = null;
      return;
    }

    const currentGen = sessionService.getSessionGeneration();
    const currentAccountId = user.accountId;

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      if (
        this.lastBackgroundTimestamp === null ||
        this.backgroundSessionGeneration !== currentGen ||
        this.backgroundAccountId !== currentAccountId
      ) {
        this.lastBackgroundTimestamp = getMonotonicNowMs();
        this.backgroundSessionGeneration = currentGen;
        this.backgroundAccountId = currentAccountId;
      }
      if (this.lockTimeoutMs <= 0 && !isLocked) {
        lockApp();
      }
    } else if (nextAppState === 'active') {
      if (this.lastBackgroundTimestamp !== null) {
        const isSameOwner =
          this.backgroundSessionGeneration === currentGen &&
          this.backgroundAccountId === currentAccountId;
        const elapsed = getMonotonicNowMs() - this.lastBackgroundTimestamp;
        this.lastBackgroundTimestamp = null;
        this.backgroundSessionGeneration = null;
        this.backgroundAccountId = null;
        if (isSameOwner && elapsed >= this.lockTimeoutMs && !isLocked) {
          lockApp();
        }
      }
    }
  };

  public async unlockWithBiometrics(): Promise<boolean> {
    if (this.unlockPromise) {
      return this.unlockPromise;
    }

    const startGen = sessionService.getSessionGeneration();
    const startAccountId = useSessionStore.getState().accountId;
    let currentUnlockPromise: Promise<boolean> | null = null;
    currentUnlockPromise = (async () => {
      try {
        this.lastAuthError = null;
        const result = await sessionService.authenticateAndUnlockWithBiometrics(
          'Unlock SCIPL Office'
        );
        const isSameOwner =
          sessionService.getSessionGeneration() === startGen &&
          useSessionStore.getState().accountId === startAccountId;
        if (result.success) {
          return isSameOwner;
        }
        if (isSameOwner) {
          this.lastAuthError = result.error || 'Biometric authentication failed.';
        }
        return false;
      } catch {
        if (
          sessionService.getSessionGeneration() === startGen &&
          useSessionStore.getState().accountId === startAccountId
        ) {
          this.lastAuthError = 'Biometric authentication failed.';
        }
        return false;
      } finally {
        if (this.unlockPromise === currentUnlockPromise) {
          this.unlockPromise = null;
        }
      }
    })();

    this.unlockPromise = currentUnlockPromise;
    return currentUnlockPromise;
  }
}

export const appLockService = new AppLockService();
