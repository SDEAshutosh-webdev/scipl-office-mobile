import { create } from 'zustand';
import { Workspace } from '@/contracts/models';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { attachmentService } from '../attachments/attachment.service';
import { useNotificationStore } from '../notifications/notification.service';
import { realtimeService } from '../realtime/realtime.service';
import { useSyncStore } from '../sync/sync.service';

export interface UserSession {
  userId: string;
  name: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
}

interface SessionState {
  isAuthenticated: boolean;
  isLocked: boolean;
  isRestoring: boolean;
  activeWorkspaceId: string;
  user: UserSession | null;
  workspaces: Workspace[];
  capabilities: string[];
  setUserSession: (session: UserSession, workspaces: Workspace[]) => Promise<void>;
  restoreSession: () => Promise<boolean>;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  refreshAccessToken: () => Promise<string | null>;
  lockApp: () => void;
  unlockApp: () => void;
  signOut: () => Promise<void>;
  can: (capability: string) => boolean;
}

// Single-flight refresh mutex to prevent duplicate concurrent refresh calls
let refreshPromise: Promise<string | null> | null = null;

const DEFAULT_WORKSPACES: Workspace[] = [
  {
    workspaceId: '1',
    roleCode: 'MD',
    roleLabel: 'Managing Director',
    scopeKind: 'Global',
    permissionVersion: '1',
    capabilities: [
      'dashboard.read',
      'tasks.read',
      'tasks.assign',
      'tasks.assign_bulk',
      'tasks.review',
      'tasks.hold',
      'tasks.close',
      'tasks.reopen',
      'attendance.read_scope',
      'divisions.read',
      'teams.read',
      'projects.read',
      'employees.read',
      'admins.manage_delegations',
      'roles.read',
    ],
    dashboardWidgets: [
      'quickAssignment',
      'taskKpis',
      'dailySummary',
      'attendanceOverview',
      'needsAttention',
      'divisionsCatalogue',
      'teamsList',
      'peopleRail',
    ],
  },
  {
    workspaceId: '2',
    roleCode: 'TeamLead',
    roleLabel: 'Team Lead - Ward Operations',
    scopeKind: 'Team',
    scopeId: '15',
    permissionVersion: '1',
    capabilities: [
      'dashboard.read',
      'tasks.read',
      'tasks.assign',
      'tasks.review',
      'attendance.read_scope',
      'teams.read',
      'employees.read',
    ],
    dashboardWidgets: [
      'quickAssignment',
      'taskKpis',
      'dailySummary',
      'attendanceOverview',
      'peopleRail',
    ],
  },
];

export const useSessionStore = create<SessionState>((set, get) => ({
  isAuthenticated: appConfig.useMockApi,
  isLocked: false,
  isRestoring: false,
  activeWorkspaceId: '1',
  user: appConfig.useMockApi
    ? {
        userId: 'emp_1',
        name: 'Ashok Rao',
        phone: '+91 98220 12345',
        accessToken: 'mock_jwt_token_md',
        refreshToken: 'mock_refresh_token_md',
      }
    : null,
  workspaces: appConfig.useMockApi ? DEFAULT_WORKSPACES : [],
  capabilities: appConfig.useMockApi ? DEFAULT_WORKSPACES[0].capabilities : [],

  setUserSession: async (session, workspaces) => {
    const activeWs = workspaces[0];
    const activeWorkspaceId = activeWs ? activeWs.workspaceId : '1';

    apiClient.setToken(session.accessToken);
    apiClient.setActiveUserId(session.userId);
    apiClient.setWorkspace(activeWorkspaceId);

    await secureStorage.saveTokens(session.accessToken, session.refreshToken);
    await secureStorage.saveSessionData({
      user: session,
      workspaces,
      activeWorkspaceId,
    });

    set({
      isAuthenticated: true,
      isLocked: false,
      user: session,
      workspaces,
      activeWorkspaceId,
      capabilities: activeWs ? activeWs.capabilities : [],
    });
  },

  restoreSession: async () => {
    set({ isRestoring: true });
    try {
      const data = await secureStorage.getSessionData();
      const accessToken = await secureStorage.getAccessToken();

      if (data && accessToken) {
        apiClient.setToken(accessToken);
        apiClient.setWorkspace(data.activeWorkspaceId);

        const currentWs = data.workspaces.find((w: Workspace) => w.workspaceId === data.activeWorkspaceId);

        set({
          isAuthenticated: true,
          isLocked: false,
          user: data.user,
          workspaces: data.workspaces,
          activeWorkspaceId: data.activeWorkspaceId,
          capabilities: currentWs ? currentWs.capabilities : [],
          isRestoring: false,
        });
        return true;
      }
    } catch {
      // Fallback if secure storage error occurs
    }

    set({ isRestoring: false });
    return false;
  },

  selectWorkspace: async (workspaceId: string) => {
    const ws = get().workspaces.find((w) => w.workspaceId === workspaceId);
    if (!ws) return;

    // Isolate & purge cache, subscriptions, and attachment state on workspace switch
    await queryClient.cancelQueries();
    queryClient.clear();
    apiClient.setWorkspace(workspaceId);
    realtimeService.connect(workspaceId);
    attachmentService.clear();

    const currentUser = get().user;
    if (currentUser) {
      await secureStorage.saveSessionData({
        user: currentUser,
        workspaces: get().workspaces,
        activeWorkspaceId: workspaceId,
      });
    }

    set({
      activeWorkspaceId: workspaceId,
      capabilities: ws.capabilities,
    });
  },

  refreshAccessToken: async () => {
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const refreshToken = await secureStorage.getRefreshToken();
        if (!refreshToken) {
          await get().signOut();
          return null;
        }

        let newAccessToken: string;
        let newRefreshToken: string;
        if (appConfig.useMockApi) {
          newAccessToken = `mock_refreshed_token_${Date.now()}`;
          newRefreshToken = `mock_refreshed_rt_${Date.now()}`;
        } else {
          const res = await apiClient.post<{ accessToken: string; refreshToken: string }>(
            '/auth/refresh',
            { refreshToken }
          );
          newAccessToken = res.accessToken;
          newRefreshToken = res.refreshToken;
        }

        await secureStorage.saveTokens(newAccessToken, newRefreshToken);
        apiClient.setToken(newAccessToken);

        const currentUser = get().user;
        if (currentUser) {
          set({
            user: {
              ...currentUser,
              accessToken: newAccessToken,
              refreshToken: newRefreshToken,
            },
          });
        }
        return newAccessToken;
      } catch {
        await get().signOut();
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  },

  lockApp: () => set({ isLocked: true }),
  unlockApp: () => set({ isLocked: false }),

  signOut: async () => {
    apiClient.cancelWorkspaceRequests();
    realtimeService.disconnect();
    attachmentService.clear();
    useSyncStore.getState().clearOutbox();
    useNotificationStore.getState().setUnreadCount(0);
    await secureStorage.clearAll();
    await queryClient.cancelQueries();
    queryClient.clear();
    apiClient.setToken(null);
    apiClient.setActiveUserId(undefined);

    set({
      isAuthenticated: false,
      isLocked: false,
      user: null,
      workspaces: [],
      capabilities: [],
      activeWorkspaceId: '1',
    });
  },

  can: (capability: string) => {
    const { capabilities } = get();
    return capabilities.includes(capability);
  },
}));

export const sessionService = {
  getActiveWorkspace: () => {
    const state = useSessionStore.getState();
    return state.workspaces.find((w) => w.workspaceId === state.activeWorkspaceId) || state.workspaces[0];
  },
  hasCapability: (cap: string) => useSessionStore.getState().can(cap),
  switchWorkspace: (workspaceId: string) => useSessionStore.getState().selectWorkspace(workspaceId),
  lock: () => useSessionStore.getState().lockApp(),
  unlock: () => useSessionStore.getState().unlockApp(),
  refresh: () => useSessionStore.getState().refreshAccessToken(),
};
