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

/**
 * Web biometric adapter (fail-closed; native device biometrics are unavailable on web
 * and backend WebAuthn/passkey endpoints are not yet provisioned).
 */
export class WebBiometricAdapter implements IBiometricAdapter {
  public async isAvailable(): Promise<boolean> {
    return false;
  }

  public async getBiometryType(): Promise<BiometryKind> {
    return 'None';
  }

  public async getSecurityCapabilities(): Promise<DeviceSecurityCapabilities> {
    return {
      platform: 'web',
      biometryAvailable: false,
      biometryType: 'None',
      deviceCredentialAvailable: false,
      enrollmentInvalidated: false,
      canEnrollAppLock: false,
      webAuthnBackendSupported: false,
    };
  }

  public async enrollBiometricGate(): Promise<BiometricAuthResult> {
    return {
      success: false,
      error: 'Biometric and WebAuthn passkey enrollment are not available on web.',
    };
  }

  public async clearEnrollmentInvalidation(): Promise<void> {
    // No-op on web
  }

  public async authenticate(_promptMessage: string): Promise<BiometricAuthResult> {
    return {
      success: false,
      error: 'Biometric authentication is not available on web. Use OTP reauthentication.',
    };
  }
}

export const biometricAdapter = new WebBiometricAdapter();
