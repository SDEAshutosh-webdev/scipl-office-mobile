import * as Keychain from 'react-native-keychain';
import { i18n } from '@/i18n';

export const ENROLLMENT_INVALIDATED_ERROR =
  'Biometric enrollment changed on this device. Fresh sign-in is required before re-enrolling biometrics.';

export function mapBiometricErrorMessage(err: unknown): { message: string; invalidated: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case Keychain.ERROR_CODE.AUTH_CANCELED:
      return { message: i18n.t('appLock.authCancelled'), invalidated: false };
    case Keychain.ERROR_CODE.BIOMETRIC_NOT_ENROLLED:
      return { message: i18n.t('appLock.notEnrolled'), invalidated: false };
    case Keychain.ERROR_CODE.PASSCODE_NOT_SET:
      return { message: i18n.t('appLock.passcodeNotSet'), invalidated: false };
    case Keychain.ERROR_CODE.BIOMETRIC_LOCKOUT:
      return { message: i18n.t('appLock.lockout'), invalidated: false };
    case Keychain.ERROR_CODE.BIOMETRIC_LOCKOUT_PERMANENT:
      return { message: i18n.t('appLock.lockoutPermanent'), invalidated: false };
    case Keychain.ERROR_CODE.BIOMETRIC_UNAVAILABLE:
    case Keychain.ERROR_CODE.BIOMETRIC_TEMPORARILY_UNAVAILABLE:
      return { message: i18n.t('appLock.hardwareUnavailable'), invalidated: false };
    case Keychain.ERROR_CODE.AUTH_INVALIDATED:
      return {
        message: i18n.t('appLock.enrollmentInvalidated'),
        invalidated: true,
      };
    default: {
      const msg = err instanceof Error ? err.message : i18n.t('appLock.authFailed');
      return { message: msg || i18n.t('appLock.authFailed'), invalidated: false };
    }
  }
}
