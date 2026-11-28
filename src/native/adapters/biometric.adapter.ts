export interface BiometricAuthResult {
  success: boolean;
  error?: string;
}

export interface IBiometricAdapter {
  isAvailable(): Promise<boolean>;
  getBiometryType(): Promise<'FaceID' | 'TouchID' | 'Biometrics' | 'None'>;
  authenticate(promptMessage: string): Promise<BiometricAuthResult>;
}

export class NativeBiometricAdapter implements IBiometricAdapter {
  // In bare React Native, wraps Android BiometricPrompt and iOS LocalAuthentication
  public async isAvailable(): Promise<boolean> {
    if (typeof __DEV__ === 'undefined' || !__DEV__) {
      // Production fail closed: Biometric hardware is not linked in this build configuration
      return false;
    }
    return true;
  }

  public async getBiometryType(): Promise<'FaceID' | 'TouchID' | 'Biometrics' | 'None'> {
    if (typeof __DEV__ === 'undefined' || !__DEV__) {
      return 'None';
    }
    return 'Biometrics';
  }

  public async authenticate(promptMessage: string): Promise<BiometricAuthResult> {
    if (typeof __DEV__ === 'undefined' || !__DEV__) {
      // Production fail closed: simulated verification MUST NOT succeed in production
      return {
        success: false,
        error: 'Biometric authentication hardware is not linked in this build configuration.',
      };
    }
    console.log(`[NativeBiometricAdapter DEV SIMULATION] Authenticating with prompt: "${promptMessage}"`);
    // Simulates instant biometric verification for developer flow
    return { success: true };
  }
}

export const biometricAdapter = new NativeBiometricAdapter();
