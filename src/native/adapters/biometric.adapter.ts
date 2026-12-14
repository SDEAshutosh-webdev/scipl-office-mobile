import { Platform } from 'react-native';
import * as Keychain from 'react-native-keychain';
import { i18n } from '@/i18n';
import { ENROLLMENT_INVALIDATED_ERROR, mapBiometricErrorMessage } from './biometric.errors';

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  enrollmentInvalidated?: boolean;
}

export type BiometryKind = 'FaceID' | 'TouchID' | 'Biometrics' | 'None';

export interface DeviceSecurityCapabilities {
  platform: 'android' | 'ios' | 'web';
  biometryAvailable: boolean;
  biometryType: BiometryKind;
  deviceCredentialAvailable: boolean;
  enrollmentInvalidated: boolean;
  canEnrollAppLock: boolean;
  webAuthnBackendSupported: boolean;
}

export interface IBiometricAdapter {
  isAvailable(): Promise<boolean>;
  getBiometryType(): Promise<BiometryKind>;
  getSecurityCapabilities(): Promise<DeviceSecurityCapabilities>;
  enrollBiometricGate(): Promise<BiometricAuthResult>;
  clearEnrollmentInvalidation(): Promise<void>;
  authenticate(promptMessage: string): Promise<BiometricAuthResult>;
}

const BIOMETRIC_ENROLLMENT_SERVICE = 'com.scipl.office.biometric.gate';
const BIOMETRIC_INVALIDATED_SERVICE = 'com.scipl.office.biometric.invalidated';

export class NativeBiometricAdapter implements IBiometricAdapter {
  private enrollmentInvalidatedInMemory = false;

  public async clearEnrollmentInvalidation(): Promise<void> {
    await Keychain.resetGenericPassword({ service: BIOMETRIC_INVALIDATED_SERVICE });
    const remaining = await Keychain.hasGenericPassword({ service: BIOMETRIC_INVALIDATED_SERVICE });
    if (remaining) {
      throw new Error('Failed to verify deletion of biometric invalidation marker.');
    }
    this.enrollmentInvalidatedInMemory = false;
  }

  private async isEnrollmentInvalidated(): Promise<boolean> {
    if (this.enrollmentInvalidatedInMemory) {
      return true;
    }
    try {
      return await Keychain.hasGenericPassword({ service: BIOMETRIC_INVALIDATED_SERVICE });
    } catch {
      // Fail closed if reading the enrollment invalidation marker fails
      return true;
    }
  }

  public async isAvailable(): Promise<boolean> {
    try {
      if (await this.isEnrollmentInvalidated()) {
        return false;
      }
      const biometryType = await Keychain.getSupportedBiometryType();
      if (biometryType !== null) {
        return true;
      }
      return await Keychain.isPasscodeAuthAvailable();
    } catch {
      return false;
    }
  }

  public async getSecurityCapabilities(): Promise<DeviceSecurityCapabilities> {
    const invalidated = await this.isEnrollmentInvalidated();
    const biometryType = await this.getBiometryType();
    let deviceCredentialAvailable = false;
    try {
      deviceCredentialAvailable = await Keychain.isPasscodeAuthAvailable();
    } catch {
      deviceCredentialAvailable = false;
    }
    const biometryAvailable = biometryType !== 'None';
    const platform = Platform.OS === 'ios' ? 'ios' : 'android';
    return {
      platform,
      biometryAvailable,
      biometryType,
      deviceCredentialAvailable,
      enrollmentInvalidated: invalidated,
      canEnrollAppLock: !invalidated && (biometryAvailable || deviceCredentialAvailable),
      webAuthnBackendSupported: false,
    };
  }

  public async getBiometryType(): Promise<'FaceID' | 'TouchID' | 'Biometrics' | 'None'> {
    try {
      const biometryType = await Keychain.getSupportedBiometryType();
      switch (biometryType) {
        case Keychain.BIOMETRY_TYPE.FACE_ID:
          return 'FaceID';
        case Keychain.BIOMETRY_TYPE.TOUCH_ID:
          return 'TouchID';
        case Keychain.BIOMETRY_TYPE.FINGERPRINT:
        case Keychain.BIOMETRY_TYPE.FACE:
        case Keychain.BIOMETRY_TYPE.IRIS:
          return 'Biometrics';
        default:
          return 'None';
      }
    } catch {
      return 'None';
    }
  }

  /**
   * Separately enrolls the biometric gate key. Must only be invoked after fresh
   * application authentication (never from an ordinary unlock request).
   * Verifies removal and replacement of any prior biometric gate BEFORE clearing
   * the enrollment invalidation marker.
   */
  public async enrollBiometricGate(): Promise<BiometricAuthResult> {
    try {
      const biometryType = await Keychain.getSupportedBiometryType();
      const passcodeAvailable = await Keychain.isPasscodeAuthAvailable().catch(() => false);
      if (!biometryType && !passcodeAvailable) {
        return {
          success: false,
          error:
            'No biometric authentication or device screen lock (PIN, pattern, or password) is configured on this device.',
        };
      }

      const accessControl = biometryType
        ? Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE
        : Keychain.ACCESS_CONTROL.DEVICE_PASSCODE;

      // 1. Remove any prior/invalidated gate and verify removal
      await Keychain.resetGenericPassword({ service: BIOMETRIC_ENROLLMENT_SERVICE });
      const oldGateStillExists = await Keychain.hasGenericPassword({
        service: BIOMETRIC_ENROLLMENT_SERVICE,
      });
      if (oldGateStillExists) {
        return {
          success: false,
          error: 'Failed to verify removal of old biometric gate.',
        };
      }

      // 2. Replace with a fresh biometric/device-credential gate and verify persistence
      const enrolled = await Keychain.setGenericPassword('scipl_biometric_gate', '1', {
        service: BIOMETRIC_ENROLLMENT_SERVICE,
        accessControl,
        accessible: Keychain.ACCESSIBLE.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
        securityLevel: Keychain.SECURITY_LEVEL.SECURE_SOFTWARE,
      });
      if (enrolled === false) {
        return {
          success: false,
          error: 'Unable to initialize native biometric protection.',
        };
      }
      const replacementVerified = await Keychain.hasGenericPassword({
        service: BIOMETRIC_ENROLLMENT_SERVICE,
      });
      if (!replacementVerified) {
        return {
          success: false,
          error: 'Failed to verify replacement of biometric gate.',
        };
      }

      // 3. Only clear invalidation marker AFTER removal & replacement are verified
      await this.clearEnrollmentInvalidation();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Unable to enroll biometric protection.',
      };
    }
  }

  public async authenticate(promptMessage: string): Promise<BiometricAuthResult> {
    try {
      if (await this.isEnrollmentInvalidated()) {
        return {
          success: false,
          enrollmentInvalidated: true,
          error: ENROLLMENT_INVALIDATED_ERROR,
        };
      }

      const biometryType = await Keychain.getSupportedBiometryType();
      const passcodeAvailable = await Keychain.isPasscodeAuthAvailable().catch(() => false);
      if (!biometryType && !passcodeAvailable) {
        return {
          success: false,
          error:
            'No biometric authentication or device screen lock (PIN, pattern, or password) is configured on this device.',
        };
      }

      // Never recreate a missing or invalidated gate from an ordinary unlock request
      const hasGate = await Keychain.hasGenericPassword({ service: BIOMETRIC_ENROLLMENT_SERVICE });
      if (!hasGate) {
        return {
          success: false,
          error: 'Device security unlock is not enrolled for this session. Fresh sign-in is required.',
        };
      }

      const accessControl = biometryType
        ? Keychain.ACCESS_CONTROL.BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE
        : Keychain.ACCESS_CONTROL.DEVICE_PASSCODE;

      const credentials = await Keychain.getGenericPassword({
        service: BIOMETRIC_ENROLLMENT_SERVICE,
        accessControl,
        authenticationPrompt: {
          title: promptMessage || i18n.t('appLock.promptTitle'),
          subtitle: i18n.t('appLock.promptSubtitle'),
          cancel: i18n.t('appLock.promptCancel'),
        },
      });

      if (credentials !== false && Boolean(credentials.password)) {
        return { success: true };
      }

      return {
        success: false,
        error: 'Biometric authentication failed.',
      };
    } catch (err) {
      const mapped = mapBiometricErrorMessage(err);
      if (mapped.invalidated) {
        this.enrollmentInvalidatedInMemory = true;
        try {
          // Persist and verify invalidation marker BEFORE deleting the old biometric gate
          const saved = await Keychain.setGenericPassword('scipl_biometric_invalidated', '1', {
            service: BIOMETRIC_INVALIDATED_SERVICE,
            accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
            securityLevel: Keychain.SECURITY_LEVEL.SECURE_SOFTWARE,
          });
          if (saved === false) {
            throw new Error('Failed to persist biometric invalidation marker.');
          }
          const verified = await Keychain.hasGenericPassword({
            service: BIOMETRIC_INVALIDATED_SERVICE,
          });
          if (!verified) {
            throw new Error('Failed to verify biometric invalidation marker.');
          }
          await Keychain.resetGenericPassword({ service: BIOMETRIC_ENROLLMENT_SERVICE });
        } catch (storageErr) {
          return {
            success: false,
            enrollmentInvalidated: true,
            error:
              storageErr instanceof Error
                ? `${ENROLLMENT_INVALIDATED_ERROR} (${storageErr.message})`
                : ENROLLMENT_INVALIDATED_ERROR,
          };
        }
      }
      return {
        success: false,
        enrollmentInvalidated: mapped.invalidated,
        error: mapped.message,
      };
    }
  }
}

export const biometricAdapter = new NativeBiometricAdapter();
