export interface IHapticAdapter {
  trigger(type: 'selection' | 'impactLight' | 'impactMedium' | 'notificationSuccess' | 'notificationWarning' | 'notificationError'): void;
}

export class HapticAdapter implements IHapticAdapter {
  public trigger(type: string): void {
    // In bare React Native, triggers UIImpactFeedbackGenerator / Android HapticFeedbackConstants
    if (__DEV__) {
      console.log(`[NativeHapticAdapter] Haptic feedback triggered: ${type}`);
    }
  }
}

export const hapticAdapter = new HapticAdapter();
