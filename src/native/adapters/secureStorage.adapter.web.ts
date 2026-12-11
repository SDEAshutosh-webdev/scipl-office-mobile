export interface ISecureStorageAdapter {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
  clear(): Promise<void>;
}

export type CredentialNamespace = 'real' | 'diag_primary' | 'diag_secondary';

/**
 * Web secure storage adapter (in-memory only).
 * Strictly avoids localStorage, sessionStorage, or IndexedDB for auth tokens.
 */
export class WebSecureStorageAdapter implements ISecureStorageAdapter {
  private readonly store = new Map<string, string>();
  private readonly namespaceOverride?: CredentialNamespace;

  constructor(namespaceOverride?: CredentialNamespace) {
    this.namespaceOverride = namespaceOverride;
  }

  private getKey(key: string): string {
    if (!key || !key.trim()) {
      throw new Error('Secure storage key must be a non-empty string.');
    }
    const ns = this.namespaceOverride ?? 'real';
    return `com.scipl.office.secure.${ns}.${key.trim()}`;
  }

  public async setItem(key: string, value: string): Promise<void> {
    this.store.set(this.getKey(key), value);
  }

  public async getItem(key: string): Promise<string | null> {
    return this.store.get(this.getKey(key)) ?? null;
  }

  public async removeItem(key: string): Promise<void> {
    this.store.delete(this.getKey(key));
  }

  public async clear(): Promise<void> {
    const ns = this.namespaceOverride ?? 'real';
    const prefix = `com.scipl.office.secure.${ns}.`;
    for (const k of Array.from(this.store.keys())) {
      if (k.startsWith(prefix)) {
        this.store.delete(k);
      }
    }
  }
}

export const secureStorageAdapter = new WebSecureStorageAdapter();
