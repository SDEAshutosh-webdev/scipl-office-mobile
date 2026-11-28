import { AppState, AppStateStatus } from 'react-native';
import { useSessionStore } from '../session/session.service';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';

export class AppLockService {
  private lastBackgroundTimestamp: number | null = null;
  private lockTimeoutMs: number = 2 * 60 * 1000; // 2 minutes inactivity default
  private isListenerActive: boolean = false;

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

  private handleAppStateChange = (nextAppState: AppStateStatus) => {
    const { isAuthenticated, isLocked, lockApp } = useSessionStore.getState();

    if (!isAuthenticated || isLocked) {
      return;
    }

    if (nextAppState === 'background' || nextAppState === 'inactive') {
      this.lastBackgroundTimestamp = Date.now();
    } else if (nextAppState === 'active') {
      if (this.lastBackgroundTimestamp) {
        const elapsed = Date.now() - this.lastBackgroundTimestamp;
        if (elapsed >= this.lockTimeoutMs) {
          lockApp();
        }
        this.lastBackgroundTimestamp = null;
      }
    }
  };

  public async unlockWithBiometrics(): Promise<boolean> {
    try {
      const isAvailable = await biometricAdapter.isAvailable();
      if (!isAvailable) {
        return false;
      }

      const result = await biometricAdapter.authenticate('Unlock SCIPL Office');
      if (result.success) {
        useSessionStore.getState().unlockApp();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }
}

export const appLockService = new AppLockService();
