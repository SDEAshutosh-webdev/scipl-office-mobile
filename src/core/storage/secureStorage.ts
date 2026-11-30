import { appConfig } from '@/core/config';
import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';
import { Workspace } from '@/contracts/models';

const KEYS = {
  ACCESS_TOKEN: 'scipl_access_token',
  REFRESH_TOKEN: 'scipl_refresh_token',
  USER_SESSION: 'scipl_user_session',
  WORKSPACES: 'scipl_workspaces',
  ACTIVE_WORKSPACE_ID: 'scipl_active_workspace_id',
  LOGOUT_TOMBSTONE: 'scipl_logout_tombstone',
  APP_LOCK_ENABLED: 'scipl_app_lock_enabled',
  FEEDBACK_PREFS: 'scipl_feedback_prefs',
};

export type SessionSource = 'mock' | 'real';

export interface StoredUserProfile {
  userId: string;
  name: string;
  phone: string;
  source?: SessionSource;
}

export function isSyntheticMockToken(token: string | null | undefined): boolean {
  return typeof token === 'string' && /^mock_/i.test(token.trim());
}

export const secureStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    if (!appConfig.useMockApi && (isSyntheticMockToken(accessToken) || isSyntheticMockToken(refreshToken))) {
      throw new Error('Synthetic mock tokens cannot be persisted in real API mode.');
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
    if (!appConfig.useMockApi && isSyntheticMockToken(token)) {
      return null;
    }
    return token;
  },

  async getRefreshToken(): Promise<string | null> {
    const token = await secureStorageAdapter.getItem(KEYS.REFRESH_TOKEN);
    if (!appConfig.useMockApi && isSyntheticMockToken(token)) {
      return null;
    }
    return token;
  },

  async saveSessionData(data: {
    user: StoredUserProfile;
    workspaces: Workspace[];
    activeWorkspaceId: string;
    accountId?: string;
    employeeId?: string;
    organisationId?: string;
    roleAssignments?: unknown[];
    memberships?: unknown;
  }): Promise<void> {
    const expectedSource: SessionSource = appConfig.useMockApi ? 'mock' : 'real';
    if (!appConfig.useMockApi && data.user.source === 'mock') {
      throw new Error('Mock-sourced session cannot be persisted in real API mode.');
    }
    // Never duplicate accessToken/refreshToken inside scipl_user_session
    const sanitizedUser: StoredUserProfile = {
      userId: data.user.userId,
      name: data.user.name,
      phone: data.user.phone,
      source: expectedSource,
    };
    try {
      await secureStorageAdapter.setItem(KEYS.USER_SESSION, JSON.stringify(sanitizedUser));
      await secureStorageAdapter.setItem(KEYS.WORKSPACES, JSON.stringify(data.workspaces));
      await secureStorageAdapter.setItem(KEYS.ACTIVE_WORKSPACE_ID, data.activeWorkspaceId);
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
    user: StoredUserProfile;
    workspaces: Workspace[];
    activeWorkspaceId: string;
  } | null> {
    const userStr = await secureStorageAdapter.getItem(KEYS.USER_SESSION);
    const workspacesStr = await secureStorageAdapter.getItem(KEYS.WORKSPACES);
    const storedWorkspaceId = await secureStorageAdapter.getItem(KEYS.ACTIVE_WORKSPACE_ID);

    if (!userStr || !workspacesStr) {
      return null;
    }

    try {
      const user = JSON.parse(userStr) as StoredUserProfile;
      const workspaces = JSON.parse(workspacesStr) as Workspace[];
      if (!user?.userId || !Array.isArray(workspaces) || workspaces.length === 0) {
        return null;
      }
      if (!appConfig.useMockApi && user.source !== 'real') {
        return null;
      }

      const validWorkspace = workspaces.find((w) => w.workspaceId === storedWorkspaceId);
      const activeWorkspaceId = validWorkspace ? validWorkspace.workspaceId : workspaces[0].workspaceId;

      return {
        user: {
          userId: user.userId,
          name: user.name,
          phone: user.phone,
          source: user.source,
        },
        workspaces,
        activeWorkspaceId,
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

  async setAppLockEnabled(enabled: boolean): Promise<void> {
    await secureStorageAdapter.setItem(KEYS.APP_LOCK_ENABLED, enabled ? '1' : '0');
  },

  async isAppLockEnabled(): Promise<boolean> {
    const raw = await secureStorageAdapter.getItem(KEYS.APP_LOCK_ENABLED);
    // Default ON unless explicitly disabled
    return raw !== '0';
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
};
