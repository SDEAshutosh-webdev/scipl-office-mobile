import * as Keychain from 'react-native-keychain';
import { appConfig } from '@/core/config';

export interface ISecureStorageAdapter {
  setItem(key: string, value: string): Promise<void>;
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
  clear(): Promise<void>;
}

const REAL_SERVICE_PREFIX = 'com.scipl.office.secure.real.';
const MOCK_SERVICE_PREFIX = 'com.scipl.office.secure.mock.';
const DIAG_PRIMARY_SERVICE_PREFIX = 'com.scipl.office.secure.diag.primary.';
const DIAG_SECONDARY_SERVICE_PREFIX = 'com.scipl.office.secure.diag.secondary.';

export type CredentialNamespace = 'real' | 'mock' | 'diag_primary' | 'diag_secondary';

export class NativeSecureStorageAdapter implements ISecureStorageAdapter {
  private readonly knownServices = new Set<string>();
  private readonly namespaceOverride?: CredentialNamespace;

  constructor(namespaceOverride?: CredentialNamespace) {
    this.namespaceOverride = namespaceOverride;
  }

  private getActivePrefix(): string {
    const ns: CredentialNamespace =
      this.namespaceOverride ?? (appConfig.useMockApi ? 'mock' : 'real');
    switch (ns) {
      case 'mock':
        return MOCK_SERVICE_PREFIX;
      case 'diag_primary':
        return DIAG_PRIMARY_SERVICE_PREFIX;
      case 'diag_secondary':
        return DIAG_SECONDARY_SERVICE_PREFIX;
      case 'real':
      default:
        return REAL_SERVICE_PREFIX;
    }
  }

  private getServiceName(key: string): string {
    if (!key || !key.trim()) {
      throw new Error('Secure storage key must be a non-empty string.');
    }
    return `${this.getActivePrefix()}${key.trim()}`;
  }

  public async setItem(key: string, value: string): Promise<void> {
    const service = this.getServiceName(key);
    const result = await Keychain.setGenericPassword(key, value, {
      service,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      securityLevel: Keychain.SECURITY_LEVEL.SECURE_SOFTWARE,
    });

    if (result === false) {
      throw new Error(`Secure storage failed to persist key "${key}".`);
    }

    this.knownServices.add(service);
  }

  public async getItem(key: string): Promise<string | null> {
    const service = this.getServiceName(key);
    const credentials = await Keychain.getGenericPassword({ service });
    if (credentials === false) {
      return null;
    }
    this.knownServices.add(service);
    return credentials.password;
  }

  public async removeItem(key: string): Promise<void> {
    const service = this.getServiceName(key);
    await Keychain.resetGenericPassword({ service });
    const remaining = await Keychain.getGenericPassword({ service });
    if (remaining !== false) {
      throw new Error(`Secure storage failed to verify deletion of key "${key}".`);
    }
    this.knownServices.delete(service);
  }

  public async clear(): Promise<void> {
    const prefix = this.getActivePrefix();
    const allServices = await Keychain.getAllGenericPasswordServices();
    const targets = new Set<string>([
      ...Array.from(this.knownServices).filter((svc) => svc.startsWith(prefix)),
      ...allServices.filter((svc) => svc.startsWith(prefix)),
    ]);

    for (const service of targets) {
      await Keychain.resetGenericPassword({ service });
      const remaining = await Keychain.getGenericPassword({ service });
      if (remaining !== false) {
        throw new Error(`Secure storage failed to clear service "${service}".`);
      }
      this.knownServices.delete(service);
    }
  }
}

export const secureStorageAdapter = new NativeSecureStorageAdapter();
