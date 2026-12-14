export enum ACCESSIBLE {
  WHEN_UNLOCKED = 'AccessibleWhenUnlocked',
  AFTER_FIRST_UNLOCK = 'AccessibleAfterFirstUnlock',
  ALWAYS = 'AccessibleAlways',
  WHEN_PASSCODE_SET_THIS_DEVICE_ONLY = 'AccessibleWhenPasscodeSetThisDeviceOnly',
  WHEN_UNLOCKED_THIS_DEVICE_ONLY = 'AccessibleWhenUnlockedThisDeviceOnly',
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 'AccessibleAfterFirstUnlockThisDeviceOnly',
}

export enum SECURITY_LEVEL {
  SECURE_SOFTWARE = 'SECURE_SOFTWARE',
  SECURE_HARDWARE = 'SECURE_HARDWARE',
  ANY = 'ANY',
}

export enum ACCESS_CONTROL {
  USER_PRESENCE = 'UserPresence',
  BIOMETRY_ANY = 'BiometryAny',
  BIOMETRY_CURRENT_SET = 'BiometryCurrentSet',
  DEVICE_PASSCODE = 'DevicePasscode',
  APPLICATION_PASSWORD = 'ApplicationPassword',
  BIOMETRY_ANY_OR_DEVICE_PASSCODE = 'BiometryAnyOrDevicePasscode',
  BIOMETRY_CURRENT_SET_OR_DEVICE_PASSCODE = 'BiometryCurrentSetOrDevicePasscode',
}

export enum AUTHENTICATION_TYPE {
  DEVICE_PASSCODE_OR_BIOMETRICS = 'AuthenticationWithBiometricsDevicePasscode',
  BIOMETRICS = 'AuthenticationWithBiometrics',
}

export enum BIOMETRY_TYPE {
  TOUCH_ID = 'TouchID',
  FACE_ID = 'FaceID',
  OPTIC_ID = 'OpticID',
  FINGERPRINT = 'Fingerprint',
  FACE = 'Face',
  IRIS = 'Iris',
}

export enum ERROR_CODE {
  PASSCODE_NOT_SET = 'E_PASSCODE_NOT_SET',
  BIOMETRIC_NOT_ENROLLED = 'E_BIOMETRIC_NOT_ENROLLED',
  BIOMETRIC_TIMEOUT = 'E_BIOMETRIC_TIMEOUT',
  BIOMETRIC_LOCKOUT = 'E_BIOMETRIC_LOCKOUT',
  BIOMETRIC_LOCKOUT_PERMANENT = 'E_BIOMETRIC_LOCKOUT_PERMANENT',
  BIOMETRIC_TEMPORARILY_UNAVAILABLE = 'E_BIOMETRIC_TEMPORARILY_UNAVAILABLE',
  BIOMETRIC_UNAVAILABLE = 'E_BIOMETRIC_UNAVAILABLE',
  AUTH_INVALIDATED = 'E_AUTH_INVALIDATED',
  AUTH_CANCELED = 'E_AUTH_CANCELED',
  AUTH_ERROR = 'E_AUTH_ERROR',
}

interface StoredCredential {
  username: string;
  password: string;
  service: string;
  storage: string;
}

const DEFAULT_SERVICE = 'default';
const mockKeychainStore = new Map<string, StoredCredential>();

export async function setGenericPassword(
  username: string,
  password: string,
  options?: { service?: string }
): Promise<{ service: string; storage: string } | false> {
  const service = options?.service || DEFAULT_SERVICE;
  mockKeychainStore.set(service, {
    username,
    password,
    service,
    storage: 'KeystoreAESGCM',
  });
  return { service, storage: 'KeystoreAESGCM' };
}

export async function getGenericPassword(options?: {
  service?: string;
}): Promise<StoredCredential | false> {
  const service = options?.service || DEFAULT_SERVICE;
  return mockKeychainStore.get(service) || false;
}

export async function hasGenericPassword(options?: { service?: string }): Promise<boolean> {
  const service = options?.service || DEFAULT_SERVICE;
  return mockKeychainStore.has(service);
}

export async function resetGenericPassword(options?: { service?: string }): Promise<boolean> {
  const service = options?.service || DEFAULT_SERVICE;
  return mockKeychainStore.delete(service);
}

export async function getAllGenericPasswordServices(): Promise<string[]> {
  return Array.from(mockKeychainStore.keys());
}

export async function getSecurityLevel(): Promise<SECURITY_LEVEL> {
  return SECURITY_LEVEL.SECURE_HARDWARE;
}

export async function getSupportedBiometryType(): Promise<BIOMETRY_TYPE | null> {
  return BIOMETRY_TYPE.FINGERPRINT;
}

export async function isPasscodeAuthAvailable(): Promise<boolean> {
  return true;
}
