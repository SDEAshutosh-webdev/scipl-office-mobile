import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';

const KEYS = {
  ACCESS_TOKEN: 'scipl_access_token',
  REFRESH_TOKEN: 'scipl_refresh_token',
  USER_SESSION: 'scipl_user_session',
  WORKSPACES: 'scipl_workspaces',
  ACTIVE_WORKSPACE_ID: 'scipl_active_workspace_id',
};

export const secureStorage = {
  async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await secureStorageAdapter.setItem(KEYS.ACCESS_TOKEN, accessToken);
    await secureStorageAdapter.setItem(KEYS.REFRESH_TOKEN, refreshToken);
  },

  async getAccessToken(): Promise<string | null> {
    return secureStorageAdapter.getItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return secureStorageAdapter.getItem(KEYS.REFRESH_TOKEN);
  },

  async saveSessionData(data: { user: any; workspaces: any[]; activeWorkspaceId: string }): Promise<void> {
    await secureStorageAdapter.setItem(KEYS.USER_SESSION, JSON.stringify(data.user));
    await secureStorageAdapter.setItem(KEYS.WORKSPACES, JSON.stringify(data.workspaces));
    await secureStorageAdapter.setItem(KEYS.ACTIVE_WORKSPACE_ID, data.activeWorkspaceId);
  },

  async getSessionData(): Promise<{ user: any; workspaces: any[]; activeWorkspaceId: string } | null> {
    const userStr = await secureStorageAdapter.getItem(KEYS.USER_SESSION);
    const workspacesStr = await secureStorageAdapter.getItem(KEYS.WORKSPACES);
    const activeWorkspaceId = (await secureStorageAdapter.getItem(KEYS.ACTIVE_WORKSPACE_ID)) || '1';

    if (!userStr || !workspacesStr) {
      return null;
    }

    try {
      return {
        user: JSON.parse(userStr),
        workspaces: JSON.parse(workspacesStr),
        activeWorkspaceId,
      };
    } catch {
      return null;
    }
  },

  async clearAll(): Promise<void> {
    await secureStorageAdapter.clear();
  },
};
