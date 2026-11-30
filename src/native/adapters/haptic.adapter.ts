import { NativeModules } from 'react-native';

export type FeedbackHapticType =
  | 'selection'
  | 'impactLight'
  | 'impactMedium'
  | 'notificationSuccess'
  | 'notificationWarning'
  | 'notificationError';

export interface IHapticAdapter {
  trigger(type: FeedbackHapticType): void;
}

interface NativeFeedbackHapticSpec {
  trigger(type: string): void;
}

export class HapticAdapter implements IHapticAdapter {
  public trigger(type: string): void {
    const nativeHaptic = NativeModules?.NativeFeedbackHaptic as
      | NativeFeedbackHapticSpec
      | undefined;
    if (!nativeHaptic || typeof nativeHaptic.trigger !== 'function') {
      return;
    }
    try {
      nativeHaptic.trigger(type);
    } catch {
      // Unsupported hardware or OS restriction must never crash business operations
    }
  }
}

export const hapticAdapter = new HapticAdapter();
