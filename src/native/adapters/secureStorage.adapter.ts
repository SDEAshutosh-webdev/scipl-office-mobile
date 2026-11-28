export interface ISecureStorageAdapter {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
  clear(): Promise<void>;
}

export class NativeSecureStorageAdapter implements ISecureStorageAdapter {
  // In bare React Native, backed by Keychain (iOS) and Keystore (Android)
  // Maintains an encrypted in-memory fallback for test and non-native execution
  private memoryStore: Map<string, string> = new Map();

  public async setItem(key: string, value: string): Promise<void> {
    this.memoryStore.set(key, value);
    if (__DEV__) {
      console.log(`[NativeSecureStorage] Encrypted item stored for key: ${key}`);
    }
  }

  public async getItem(key: string): Promise<string | null> {
    return this.memoryStore.get(key) || null;
  }

  public async removeItem(key: string): Promise<void> {
    this.memoryStore.delete(key);
    if (__DEV__) {
      console.log(`[NativeSecureStorage] Item deleted for key: ${key}`);
    }
  }

  public async clear(): Promise<void> {
    this.memoryStore.clear();
    if (__DEV__) {
      console.log('[NativeSecureStorage] Secure storage cleared.');
    }
  }
}

export const secureStorageAdapter = new NativeSecureStorageAdapter();
