import { AppState, AppStateStatus } from 'react-native';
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
  private lockTimeoutMs: number = 2 * 60 * 1000; // 2 minutes inactivity default
  private isListenerActive: boolean = false;
  private unlockPromise: Promise<boolean> | null = null;
  private lastAuthError: string | null = null;

  public initialize(timeoutMs?: number) {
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
    const { isAuthenticated, user, isLocked, appLockEnabled, lockApp } =
      useSessionStore.getState();

    if (!isAuthenticated || !user || !appLockEnabled) {
      this.lastBackgroundTimestamp = null;
      return;
    }

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      if (this.lastBackgroundTimestamp === null) {
        this.lastBackgroundTimestamp = getMonotonicNowMs();
      }
      if (this.lockTimeoutMs <= 0 && !isLocked) {
        lockApp();
      }
    } else if (nextAppState === 'active') {
      if (this.lastBackgroundTimestamp !== null) {
        const elapsed = getMonotonicNowMs() - this.lastBackgroundTimestamp;
        this.lastBackgroundTimestamp = null;
        if (elapsed >= this.lockTimeoutMs && !isLocked) {
          lockApp();
        }
      }
    }
  };

  public async unlockWithBiometrics(): Promise<boolean> {
    if (this.unlockPromise) {
      return this.unlockPromise;
    }

    let currentUnlockPromise: Promise<boolean> | null = null;
    currentUnlockPromise = (async () => {
      try {
        this.lastAuthError = null;
        const result = await sessionService.authenticateAndUnlockWithBiometrics(
          'Unlock SCIPL Office'
        );
        if (result.success) {
          return true;
        }
        this.lastAuthError = result.error || 'Biometric authentication failed.';
        return false;
      } catch {
        this.lastAuthError = 'Biometric authentication failed.';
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
