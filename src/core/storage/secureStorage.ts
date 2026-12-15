import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';
import { validateUnifiedUserProfile } from '@/contracts/unifiedProfile';

const KEYS = {
  ACCESS_TOKEN: 'scipl_access_token',
  REFRESH_TOKEN: 'scipl_refresh_token',
  USER_SESSION: 'scipl_user_session',
  WORKSPACES: 'scipl_workspaces',
  ACTIVE_WORKSPACE_ID: 'scipl_active_workspace_id',
  LOGOUT_TOMBSTONE: 'scipl_logout_tombstone',
  APP_LOCK_ENABLED: 'scipl_app_lock_enabled',
  FEEDBACK_PREFS: 'scipl_feedback_prefs',
  DEVICE_UUID: 'scipl_device_uuid',
};

export type SessionSource = 'real';

export interface StoredUserProfile {
  userId: string;
  name: string;
  phone: string;
  source?: SessionSource;
}

export function isSyntheticMockToken(token: string | null | undefined): boolean {
  if (typeof token !== 'string') {
    return false;
  }
  const trimmed = token.trim();
  return /^(mock_|dev_local_|dev_mock_)/i.test(trimmed);
}

export const secureStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    if (isSyntheticMockToken(accessToken) || isSyntheticMockToken(refreshToken)) {
      throw new Error('Synthetic mock tokens cannot be persisted.');
    }
    try {
      await secureStorageAdapter.setItem(KEYS.ACCESS_TOKEN, accessToken);
      await secureStorageAdapter.setItem(KEYS.REFRESH_TOKEN, refreshToken);
    } catch (err) {
      try {
        await this.clearCredentials();
      } catch {
        // Best-effort rollback on partial token write (preserves logout tombstone)
      }
      throw err;
    }
  },

  async getAccessToken(): Promise<string | null> {
    const token = await secureStorageAdapter.getItem(KEYS.ACCESS_TOKEN);
    if (isSyntheticMockToken(token)) {
      return null;
    }
    return token;
  },

  async getRefreshToken(): Promise<string | null> {
    const token = await secureStorageAdapter.getItem(KEYS.REFRESH_TOKEN);
    if (isSyntheticMockToken(token)) {
      return null;
    }
    return token;
  },

  async saveSessionData(data: {
    accountId: string;
    employeeId: string;
    organisationId: string;
    displayName: string;
    phone?: string;
    designation?: string;
    source: SessionSource;
    roleAssignments: import('@/core/auth/authorization').ScopedRoleAssignment[];
    memberships: import('@/core/auth/authorization').OrganisationalMemberships;
    effectiveCapabilities: string[];
    permissionVersion: string;
  }): Promise<void> {
    const expectedSource: SessionSource = 'real';
    if (data.source !== 'real') {
      throw new Error('Only real-sourced sessions can be persisted.');
    }
    // Never duplicate accessToken/refreshToken inside scipl_user_session
    const payload = {
      version: 2 as const,
      accountId: data.accountId,
      employeeId: data.employeeId,
      organisationId: data.organisationId,
      displayName: data.displayName,
      phone: data.phone,
      designation: data.designation,
      source: expectedSource,
      roleAssignments: data.roleAssignments,
      memberships: data.memberships,
      effectiveCapabilities: data.effectiveCapabilities,
      permissionVersion: data.permissionVersion,
    };
    try {
      await secureStorageAdapter.setItem(KEYS.USER_SESSION, JSON.stringify(payload));
    } catch (err) {
      try {
        await this.clearCredentials();
      } catch {
        // Best-effort rollback on partial session write (preserves logout tombstone)
      }
      throw err;
    }
  },

  async getSessionData(): Promise<{
    version: 2;
    accountId: string;
    employeeId: string;
    organisationId: string;
    displayName: string;
    phone?: string;
    designation?: string;
    source: SessionSource;
    roleAssignments: import('@/core/auth/authorization').ScopedRoleAssignment[];
    memberships: import('@/core/auth/authorization').OrganisationalMemberships;
    effectiveCapabilities: string[];
    permissionVersion: string;
  } | null> {
    const userStr = await secureStorageAdapter.getItem(KEYS.USER_SESSION);
    if (!userStr) {
      return null;
    }

    try {
      const parsed = JSON.parse(userStr) as Record<string, unknown>;
      if (parsed?.version !== 2) {
        return null;
      }
      if (parsed.source !== 'real') {
        return null;
      }
      const profile = validateUnifiedUserProfile(parsed);
      return {
        version: 2,
        accountId: profile.accountId,
        employeeId: profile.employeeId,
        organisationId: profile.organisationId,
        displayName: profile.displayName,
        phone: profile.phone,
        designation: profile.designation,
        source: parsed.source as SessionSource,
        roleAssignments: profile.roleAssignments,
        memberships: profile.memberships,
        effectiveCapabilities: profile.effectiveCapabilities,
        permissionVersion: profile.permissionVersion,
      };
    } catch {
      return null;
    }
  },

  async markLoggedOut(): Promise<void> {
    await secureStorageAdapter.setItem(KEYS.LOGOUT_TOMBSTONE, '1');
  },

  async clearLogoutMarker(): Promise<void> {
    await secureStorageAdapter.removeItem(KEYS.LOGOUT_TOMBSTONE);
  },

  async isMarkedLoggedOut(): Promise<boolean> {
    return (await secureStorageAdapter.getItem(KEYS.LOGOUT_TOMBSTONE)) === '1';
  },

  async setAppLockEnabled(enabled: boolean, accountId?: string): Promise<void> {
    const key = accountId ? `${KEYS.APP_LOCK_ENABLED}_${accountId}` : KEYS.APP_LOCK_ENABLED;
    await secureStorageAdapter.setItem(key, enabled ? '1' : '0');
  },

  async isAppLockEnabled(accountId?: string): Promise<boolean> {
    const key = accountId ? `${KEYS.APP_LOCK_ENABLED}_${accountId}` : KEYS.APP_LOCK_ENABLED;
    const raw = await secureStorageAdapter.getItem(key);
    // Default OFF for new accounts/devices unless explicitly enabled after native auth
    return raw === '1';
  },

  async saveFeedbackPreferences(prefs: {
    soundEnabled: boolean;
    interactionSoundsEnabled: boolean;
    hapticEnabled: boolean;
    mascotEnabled: boolean;
  }): Promise<void> {
    await secureStorageAdapter.setItem(KEYS.FEEDBACK_PREFS, JSON.stringify(prefs));
  },

  async getFeedbackPreferences(): Promise<{
    soundEnabled: boolean;
    interactionSoundsEnabled: boolean;
    hapticEnabled: boolean;
    mascotEnabled: boolean;
  } | null> {
    const raw = await secureStorageAdapter.getItem(KEYS.FEEDBACK_PREFS);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<{
        soundEnabled: boolean;
        interactionSoundsEnabled: boolean;
        hapticEnabled: boolean;
        mascotEnabled: boolean;
      }>;
      return {
        soundEnabled: parsed.soundEnabled !== false,
        interactionSoundsEnabled: parsed.interactionSoundsEnabled !== false,
        hapticEnabled: parsed.hapticEnabled !== false,
        mascotEnabled: parsed.mascotEnabled !== false,
      };
    } catch {
      return null;
    }
  },

  async clearCredentials(): Promise<void> {
    const keys = [
      KEYS.ACCESS_TOKEN,
      KEYS.REFRESH_TOKEN,
      KEYS.USER_SESSION,
      KEYS.WORKSPACES,
      KEYS.ACTIVE_WORKSPACE_ID,
    ];
    const results = await Promise.allSettled(
      keys.map((key) => secureStorageAdapter.removeItem(key))
    );
    const rejected = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected'
    );
    if (rejected.length > 0) {
      const firstReason = rejected[0].reason;
      throw firstReason instanceof Error
        ? firstReason
        : new Error(`Failed to clear ${rejected.length} credential key(s).`);
    }
  },

  async clearAll(): Promise<void> {
    await secureStorageAdapter.clear();
  },

  async getOrCreateDeviceUuid(): Promise<string> {
    try {
      const existing = await secureStorageAdapter.getItem(KEYS.DEVICE_UUID);
      if (existing && existing.trim()) {
        return existing.trim();
      }
    } catch {
      // Fall through to generate a fresh device UUID if storage read fails
    }

    const randomUuid =
      typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });

    try {
      await secureStorageAdapter.setItem(KEYS.DEVICE_UUID, randomUuid);
    } catch {
      // Best-effort persistence; still return generated UUID for this session
    }
    return randomUuid;
  },

  async getNavPreferences(scopeKey: string): Promise<string | null> {
    if (!scopeKey || scopeKey === 'anonymous') return null;
    try {
      return await secureStorageAdapter.getItem(`scipl_nav_prefs_${scopeKey}`);
    } catch {
      return null;
    }
  },

  async saveNavPreferences(scopeKey: string, serialized: string): Promise<void> {
    if (!scopeKey || scopeKey === 'anonymous') return;
    try {
      await secureStorageAdapter.setItem(`scipl_nav_prefs_${scopeKey}`, serialized);
    } catch {
      // Best-effort preference persistence
    }
  },
};
