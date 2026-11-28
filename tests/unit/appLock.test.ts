import { appLockService } from '@/engines/app-lock/appLock.service';
import { useSessionStore } from '@/engines/session/session.service';

describe('App Lock Engine (NATIVE-03)', () => {
  beforeEach(() => {
    useSessionStore.setState({
      isAuthenticated: true,
      isLocked: false,
    });
  });

  it('locks the app on demand', () => {
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(true);
  });

  it('unlocks the app on demand', () => {
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(true);

    useSessionStore.getState().unlockApp();
    expect(useSessionStore.getState().isLocked).toBe(false);
  });

  it('authenticates with biometrics and unlocks', async () => {
    useSessionStore.getState().lockApp();
    expect(useSessionStore.getState().isLocked).toBe(true);

    const success = await appLockService.unlockWithBiometrics();
    expect(success).toBe(true);
    expect(useSessionStore.getState().isLocked).toBe(false);
  });
});
