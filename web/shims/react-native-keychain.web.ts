export const ACCESSIBLE = {};
export const SECURITY_LEVEL = {};
export const ERROR_CODE = {};

export async function setGenericPassword(): Promise<false> {
  throw new Error('react-native-keychain is not supported on web.');
}

export async function getGenericPassword(): Promise<false> {
  return false;
}

export async function resetGenericPassword(): Promise<boolean> {
  return false;
}

export async function getAllGenericPasswordServices(): Promise<string[]> {
  return [];
}
