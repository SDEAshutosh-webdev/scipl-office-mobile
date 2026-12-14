export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  enrollmentInvalidated?: boolean;
}

export interface IBiometricAdapter {
  isAvailable(): Promise<boolean>;
  getBiometryType(): Promise<'FaceID' | 'TouchID' | 'Biometrics' | 'None'>;
  enrollBiometricGate(): Promise<BiometricAuthResult>;
  clearEnrollmentInvalidation(): Promise<void>;
  authenticate(promptMessage: string): Promise<BiometricAuthResult>;
}

/**
 * Web biometric adapter (fail-closed; native device biometrics are unavailable on web).
 */
export class WebBiometricAdapter implements IBiometricAdapter {
  public async isAvailable(): Promise<boolean> {
    return false;
  }

  public async getBiometryType(): Promise<'FaceID' | 'TouchID' | 'Biometrics' | 'None'> {
    return 'None';
  }

  public async enrollBiometricGate(): Promise<BiometricAuthResult> {
    return {
      success: false,
      error: 'Biometric authentication is not available on web.',
    };
  }

  public async clearEnrollmentInvalidation(): Promise<void> {
    // No-op on web
  }

  public async authenticate(_promptMessage: string): Promise<BiometricAuthResult> {
    return {
      success: false,
      error: 'Biometric authentication is not available on web.',
    };
  }
}

export const biometricAdapter = new WebBiometricAdapter();
