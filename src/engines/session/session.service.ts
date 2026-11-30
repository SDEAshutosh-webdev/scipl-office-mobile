import { create } from 'zustand';
import { Workspace } from '@/contracts/models';
import {
  ScopeType,
  ScopedRoleAssignment,
  OrganisationalMemberships,
  hasScopedCapability,
} from '@/core/auth/authorization';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { secureStorage, isSyntheticMockToken } from '@/core/storage/secureStorage';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import { attachmentService } from '../attachments/attachment.service';
import { useNotificationStore, notificationEngine } from '../notifications/notification.service';
import { realtimeService } from '../realtime/realtime.service';
import { useSyncStore } from '../sync/sync.service';
import { useFeedbackStore } from '../feedback/feedback.service';
import { voiceService } from '../voice/voice.service';
import { offlineService } from '../offline/offline.service';
import { offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';

export interface UserSession {
  userId: string;
  name: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
}

interface SessionState {
  isAuthenticated: boolean;
  hasRestoredCredentials: boolean;
  isLocked: boolean;
  appLockEnabled: boolean;
  lockInstanceId: number;
  isRestoring: boolean;
  activeWorkspaceId: string;
  accountId: string;
  employeeId: string;
  organisationId: string;
  permissionGeneration: number;
  roleAssignments: ScopedRoleAssignment[];
  memberships: OrganisationalMemberships | null;
  user: UserSession | null;
  workspaces: Workspace[];
  capabilities: string[];
  lastSignOutPersistenceError: string | null;
  setUserSession: (session: UserSession, workspaces: Workspace[]) => Promise<void>;
  restoreSession: () => Promise<boolean>;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  refreshAccessToken: () => Promise<string | null>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  lockApp: () => void;
  signOut: () => Promise<void>;
  bumpPermissionGeneration: () => void;
  can: (capability: string, scopeType?: ScopeType, scopeId?: string) => boolean;
}

// Single-flight refresh and restore mutexes to prevent duplicate concurrent operations
let refreshPromise: Promise<string | null> | null = null;
let restorePromise: Promise<boolean> | null = null;
// Monotonic generation counters to fence off stale async login/logout/refresh/restore/workspace ops
let sessionGeneration = 0;
let workspaceGeneration = 0;
let lockInstanceCounter = 0;
// Serialized persistence queue to prevent concurrent storage operations from interleaving
let persistenceQueue: Promise<void> = Promise.resolve();

function enqueuePersistence<T>(task: () => Promise<T>): Promise<T> {
  const next = persistenceQueue.then(task, task);
  persistenceQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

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

export const useSessionStore = create<SessionState>((set, get) => {
  const invalidateSessionImmediate = async (
    gen: number,
    options: {
      hasRestoredCredentials: boolean;
      isRestoring?: boolean;
      clearQueryCache?: boolean;
      resetLastSignOutError?: boolean;
    }
  ): Promise<boolean> => {
    if (gen !== sessionGeneration) {
      return false;
    }
    apiClient.setToken(null);
    apiClient.setActiveUserId(undefined);
    apiClient.cancelWorkspaceRequests();
    realtimeService.disconnect();
    attachmentService.clear();
    useSyncStore.getState().clearOutbox();
    useNotificationStore.getState().setUnreadCount(0);
    notificationEngine.resetForSessionChange();
    useFeedbackStore.getState().resetOnSessionChange();
    void voiceService.cancelAndCleanupOnLifecycleBoundary();

    set({
      isAuthenticated: false,
      accountId: undefined,
      employeeId: undefined,
      organisationId: undefined,
      roleAssignments: [],
      memberships: null,
      permissionGeneration: get().permissionGeneration + 1,
      hasRestoredCredentials: options.hasRestoredCredentials,
      isLocked: false,
      user: null,
      workspaces: [],
      capabilities: [],
      activeWorkspaceId: '1',
      ...(options.isRestoring !== undefined ? { isRestoring: options.isRestoring } : {}),
      ...(options.resetLastSignOutError ? { lastSignOutPersistenceError: null } : {}),
    });

    if (options.clearQueryCache !== false) {
      await queryClient.cancelQueries();
      if (gen !== sessionGeneration) {
        return false;
      }
      queryClient.clear();
    }
    return gen === sessionGeneration;
  };

  return {
    isAuthenticated: appConfig.useMockApi,
    hasRestoredCredentials: appConfig.useMockApi,
    isLocked: false,
    appLockEnabled: true,
    lockInstanceId: 0,
    isRestoring: false,
    activeWorkspaceId: '1',
    accountId: appConfig.useMockApi ? 'emp_1' : '',
    employeeId: appConfig.useMockApi ? 'emp_1' : '',
    organisationId: '1',
    permissionGeneration: 0,
    roleAssignments: [],
    memberships: null,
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
    lastSignOutPersistenceError: null,

    setUserSession: async (session, workspaces) => {
      if (
        !appConfig.useMockApi &&
        (isSyntheticMockToken(session.accessToken) || isSyntheticMockToken(session.refreshToken))
      ) {
        throw new Error('Synthetic mock credentials are rejected in real/release mode.');
      }
      const gen = ++sessionGeneration;
      workspaceGeneration++;
      refreshPromise = null;

      // Immediately invalidate any previous account's credentials, requests, protected cache, and state
      // (critical when two accounts share the same workspaceId or when replacement persistence fails).
      const stillCurrent = await invalidateSessionImmediate(gen, {
        hasRestoredCredentials: false,
        resetLastSignOutError: true,
      });
      if (!stillCurrent) {
        return;
      }

      const activeWs = workspaces[0];
      const activeWorkspaceId = activeWs ? activeWs.workspaceId : '1';

      await enqueuePersistence(async () => {
        if (gen !== sessionGeneration) {
          return;
        }
        // Persist an invalidation marker BEFORE destructive account replacement,
        // then clear old credentials, write the new session, and remove the marker only on success.
        await secureStorage.markLoggedOut();
        await secureStorage.clearCredentials();
        await secureStorage.saveTokens(session.accessToken, session.refreshToken);
        await secureStorage.saveSessionData({
          user: session,
          workspaces,
          activeWorkspaceId,
        });
        await secureStorage.clearLogoutMarker();
      });

      if (gen !== sessionGeneration) {
        return;
      }

      // Coordinate biometric re-enrollment with session ownership and persistence queue,
      // and revalidate generation before activating credentials.
      await enqueuePersistence(async () => {
        if (gen !== sessionGeneration) {
          return;
        }
        try {
          await biometricAdapter.enrollBiometricGate();
        } catch {
          // Biometric enrollment failure must not bypass generation checks or crash login
        }
      });

      if (gen !== sessionGeneration) {
        return;
      }

      // Activate API credentials and authenticated state only AFTER persistence & revalidation succeed
      apiClient.setToken(session.accessToken);
      apiClient.setActiveUserId(session.userId);
      apiClient.setOrganisation('org-scipl');
      apiClient.setWorkspace(activeWorkspaceId);

      const mappedAssignments: ScopedRoleAssignment[] = workspaces.map((ws) => ({
        roleId: `role-${ws.roleCode.toLowerCase()}`,
        roleCode: ws.roleCode,
        scopeType: ws.scopeKind === 'Global' ? 'organisation' : 'division',
        scopeId: ws.workspaceId,
        capabilities: ws.capabilities,
      }));

      set({
        isAuthenticated: true,
        hasRestoredCredentials: true,
        isLocked: false,
        accountId: session.userId,
        employeeId: `emp-${session.userId}`,
        organisationId: 'org-scipl',
        roleAssignments: mappedAssignments,
        memberships: {
          organisationId: 'org-scipl',
          divisionIds: ['div-1'],
          teamIds: ['team-1'],
          projectIds: ['proj-1'],
        },
        user: session,
        workspaces,
        activeWorkspaceId,
        capabilities: activeWs ? activeWs.capabilities : [],
        lastSignOutPersistenceError: null,
      });

      if (offlineDbAdapter.isNativeAvailable()) {
        try {
          await useSyncStore.getState().restoreFromOfflineDb(session.userId, activeWorkspaceId);
          await attachmentService.cleanupAbandonedFiles();
        } catch {
          // Do not delete unrecovered attachments if offline DB recovery fails
        }
      }
    },

    restoreSession: async () => {
      if (restorePromise) {
        return restorePromise;
      }

      const gen = sessionGeneration;
      let currentRestorePromise: Promise<boolean> | null = null;
      currentRestorePromise = (async () => {
        set({ isRestoring: true });

        const failClosed = async (
          hasRestoredCredentials: boolean,
          clearStoredCredentials: boolean
        ): Promise<false> => {
          if (gen !== sessionGeneration) {
            return false;
          }
          // Bump sessionGeneration on fail-closed invalidation so any pending refresh or
          // overlapping operation from the same generation cannot reactivate this session.
          const nextGen = ++sessionGeneration;
          refreshPromise = null;
          await invalidateSessionImmediate(nextGen, {
            hasRestoredCredentials,
            isRestoring: false,
          });

          if (clearStoredCredentials) {
            await enqueuePersistence(async () => {
              if (nextGen === sessionGeneration) {
                try {
                  await secureStorage.clearCredentials();
                } catch {
                  // Remain fail-closed
                }
              }
            });
          }

          return false;
        };

        try {
          if (await secureStorage.isMarkedLoggedOut()) {
            return await failClosed(false, true);
          }

          const appLockEnabled = await secureStorage.isAppLockEnabled();
          const data = await secureStorage.getSessionData();
          const accessToken = await secureStorage.getAccessToken();
          const refreshToken = await secureStorage.getRefreshToken();

          if (gen !== sessionGeneration) {
            return false;
          }

          if (data && accessToken) {
            const shouldLockOnRestore = appLockEnabled;
            const nextLockId = shouldLockOnRestore ? ++lockInstanceCounter : get().lockInstanceId;

            if (appConfig.useMockApi) {
              if (gen !== sessionGeneration) {
                return false;
              }
              apiClient.setToken(accessToken);
              apiClient.setActiveUserId(data.user.userId);
              apiClient.setWorkspace(data.activeWorkspaceId);

              const currentWs = data.workspaces.find((w: Workspace) => w.workspaceId === data.activeWorkspaceId);
              set({
                isAuthenticated: true,
                hasRestoredCredentials: true,
                isLocked: shouldLockOnRestore,
                appLockEnabled,
                lockInstanceId: nextLockId,
                user: {
                  ...data.user,
                  accessToken,
                  refreshToken: refreshToken || '',
                },
                workspaces: data.workspaces,
                activeWorkspaceId: data.activeWorkspaceId,
                accountId: data.user.userId,
                employeeId: data.user.userId,
                organisationId: data.activeWorkspaceId || '1',
                capabilities: currentWs ? currentWs.capabilities : [],
                isRestoring: false,
              });
              // P5-F02: Run unified post-auth offline/sync recovery in mock mode too
              if (gen === sessionGeneration) {
                await offlineService.initialize().catch(() => undefined);
                await useSyncStore.getState().restoreFromOfflineDb(data.user.userId, data.activeWorkspaceId).catch(() => undefined);
              }
              return true;
            }

            // Real API mode: credential restoration does NOT grant authentication without server validation.
            apiClient.setToken(accessToken);
            apiClient.setActiveUserId(data.user.userId);
            apiClient.setWorkspace(data.activeWorkspaceId);
            set({
              isAuthenticated: false,
              hasRestoredCredentials: true,
              isLocked: shouldLockOnRestore,
              appLockEnabled,
              lockInstanceId: nextLockId,
              user: null,
              workspaces: [],
              capabilities: [],
              isRestoring: false,
            });

            try {
              const profile = await apiClient.get<{
                accountId: string;
                employeeId: string;
                organisationId: string;
                roleAssignments: ScopedRoleAssignment[];
                memberships: OrganisationalMemberships;
              }>('/me');
              if (gen !== sessionGeneration) {
                return false;
              }
              if (!profile || !profile.accountId || !profile.employeeId || !profile.organisationId) {
                return await failClosed(true, false);
              }
              apiClient.setOrganisation(profile.organisationId);
              const serverWorkspaces = data.workspaces && data.workspaces.length > 0 ? data.workspaces : [];
              const validWs =
                serverWorkspaces.find((w) => w.workspaceId === data.activeWorkspaceId) ||
                serverWorkspaces[0];

              set({
                isAuthenticated: true,
                hasRestoredCredentials: true,
                isLocked: shouldLockOnRestore,
                appLockEnabled,
                lockInstanceId: nextLockId,
                accountId: profile.accountId,
                employeeId: profile.employeeId,
                organisationId: profile.organisationId,
                roleAssignments: profile.roleAssignments ?? [],
                memberships: profile.memberships ?? null,
                user: {
                  ...data.user,
                  accessToken,
                  refreshToken: refreshToken || '',
                },
                workspaces: serverWorkspaces,
                activeWorkspaceId: validWs ? validWs.workspaceId : '1',
                capabilities: [],
                isRestoring: false,
              });

              if (offlineDbAdapter.isNativeAvailable()) {
                try {
                  if (shouldLockOnRestore) {
                    await offlineService.recoverScopeAfterRestart(data.user.userId, validWs.workspaceId);
                  } else {
                    await useSyncStore.getState().restoreFromOfflineDb(data.user.userId, validWs.workspaceId);
                  }
                  await attachmentService.cleanupAbandonedFiles();
                } catch {
                  // Preserve attachments when offline DB recovery fails
                }
              }
              return true;
            } catch {
              return await failClosed(true, false);
            }
          }

          // Missing, partial, or malformed storage must fail closed and clear any leftover credentials
          return await failClosed(false, Boolean(data || accessToken || refreshToken));
        } catch {
          return await failClosed(false, false);
        } finally {
          if (restorePromise === currentRestorePromise) {
            restorePromise = null;
          }
        }
      })();

      restorePromise = currentRestorePromise;
      return currentRestorePromise;
    },

    selectWorkspace: async (workspaceId: string) => {
      const gen = sessionGeneration;
      const wsGen = ++workspaceGeneration;
      const ws = get().workspaces.find((w) => w.workspaceId === workspaceId);
      if (!ws) return;

      // Isolate & purge cache, subscriptions, feedback actions/audio, voice, and attachment state on workspace switch
      useFeedbackStore.getState().resetOnSessionChange();
      void voiceService.cancelAndCleanupOnLifecycleBoundary();
      await queryClient.cancelQueries();
      if (gen !== sessionGeneration || wsGen !== workspaceGeneration) {
        return;
      }
      queryClient.clear();
      apiClient.setWorkspace(workspaceId);
      realtimeService.connect(workspaceId);
      notificationEngine.resetForSessionChange();
      attachmentService.clear({ skipCleanup: true });

      const currentUser = get().user;
      const workspaces = get().workspaces;
      set({
        activeWorkspaceId: workspaceId,
        roleAssignments: ws
          ? [
              {
                roleId: `role-${ws.roleCode.toLowerCase()}`,
                roleCode: ws.roleCode,
                scopeType: ws.scopeKind === 'Global' ? 'organisation' : 'division',
                scopeId: ws.workspaceId,
                capabilities: ws.capabilities,
              },
            ]
          : [],
        capabilities: ws.capabilities,
      });

      if (currentUser && offlineDbAdapter.isNativeAvailable()) {
        try {
          await useSyncStore.getState().restoreFromOfflineDb(currentUser.userId, workspaceId);
          await attachmentService.cleanupAbandonedFiles();
        } catch {
          // Do not run abandoned cleanup if durable file refs could not be restored
        }
      }

      if (currentUser) {
        await enqueuePersistence(async () => {
          if (gen !== sessionGeneration || wsGen !== workspaceGeneration) {
            return;
          }
          await secureStorage.saveSessionData({
            user: currentUser,
            workspaces,
            activeWorkspaceId: workspaceId,
        roleAssignments: ws
          ? [
              {
                roleId: `role-${ws.roleCode.toLowerCase()}`,
                roleCode: ws.roleCode,
                scopeType: ws.scopeKind === 'Global' ? 'organisation' : 'division',
                scopeId: ws.workspaceId,
                capabilities: ws.capabilities,
              },
            ]
          : [],
          });
        });
      }
    },

    refreshAccessToken: async () => {
      const state = get();
      if (!state.isAuthenticated || !state.user) {
        return null;
      }
      if (refreshPromise) {
        return refreshPromise;
      }

      const gen = sessionGeneration;
      let currentRefreshPromise: Promise<string | null> | null = null;
      currentRefreshPromise = (async () => {
        try {
          if (await secureStorage.isMarkedLoggedOut()) {
            await invalidateSessionImmediate(gen, { hasRestoredCredentials: false });
            return null;
          }
          const refreshToken = await secureStorage.getRefreshToken();
          if (gen !== sessionGeneration) {
            return null;
          }
          if (!refreshToken) {
            await get().signOut();
            return null;
          }

          const res = appConfig.useMockApi
            ? {
              accessToken: `mock_refreshed_token_${Date.now()}`,
              refreshToken: `mock_refreshed_rt_${Date.now()}`,
            }
            : await apiClient.post<{ accessToken: string; refreshToken: string }>(
              '/auth/refresh',
              { refreshToken }
            );
          const newAccessToken = res.accessToken;
          const newRefreshToken = res.refreshToken;

          const currentStateAfterPost = get();
          if (
            gen !== sessionGeneration ||
            !currentStateAfterPost.isAuthenticated ||
            !currentStateAfterPost.user
          ) {
            return null;
          }

          let persisted = false;
          await enqueuePersistence(async () => {
            if (gen !== sessionGeneration) {
              return;
            }
            await secureStorage.saveTokens(newAccessToken, newRefreshToken);
            persisted = true;
          });

          const stateAfterPersist = get();
          if (
            !persisted ||
            gen !== sessionGeneration ||
            !stateAfterPersist.isAuthenticated ||
            !stateAfterPersist.user
          ) {
            return null;
          }

          apiClient.setToken(newAccessToken);

          set({
            user: {
              ...stateAfterPersist.user,
              accessToken: newAccessToken,
              refreshToken: newRefreshToken,
            },
          });
          return newAccessToken;
        } catch {
          if (gen === sessionGeneration) {
            await get().signOut();
          }
          return null;
        } finally {
          // Ownership check: an old refresh must never clear a newer session's refresh mutex
          if (refreshPromise === currentRefreshPromise) {
            refreshPromise = null;
          }
        }
      })();

      refreshPromise = currentRefreshPromise;
      return currentRefreshPromise;
    },

    setAppLockEnabled: async (enabled: boolean) => {
      await secureStorage.setAppLockEnabled(enabled);
      set({ appLockEnabled: enabled });
    },

    lockApp: () => {
      const { isAuthenticated, user } = get();
      if (!isAuthenticated || !user) {
        return;
      }
      const nextLockId = ++lockInstanceCounter;
      // Clear confidential toasts, voice sessions, and active audio before presenting app-lock screen
      useFeedbackStore.getState().resetOnSessionChange();
      void voiceService.cancelAndCleanupOnLifecycleBoundary();
      set({ isLocked: true, lockInstanceId: nextLockId });
    },

    /**
     * Signs out the active user and fences any in-flight async operations.
     *
     * Security note (server revocation dependency):
     * Client-side logout tombstone persistence and Keychain/Keystore deletion cannot
     * revoke already-issued tokens on the server if local storage deletion fails or
     * a token was previously exfiltrated. Complete session revocation depends on the
     * backend revoking the refresh token and enforcing short-lived access tokens (Phase 6B).
     */
    signOut: async () => {
      const prevAccountId = get().user?.userId;
      const gen = ++sessionGeneration;
      workspaceGeneration++;
      refreshPromise = null;

      // 1. Immediately invalidate in-memory auth, API credentials, and active requests/caches
      //    before any async storage I/O so stale operations cannot observe or restore auth.
      await invalidateSessionImmediate(gen, {
        hasRestoredCredentials: false,
        resetLastSignOutError: true,
      });

      // 2. Persist logout tombstone BEFORE credential deletion, preserve it throughout
      //    cleanup (removed only after successful new session establishment), and handle
      //    combined marker-write + credential-deletion failures explicitly.
      await enqueuePersistence(async () => {
        if (gen !== sessionGeneration) {
          return;
        }
        let markerWriteError: unknown = null;
        let credentialDeleteError: unknown = null;

        try {
          await secureStorage.markLoggedOut();
        } catch (err) {
          markerWriteError = err;
        }

        try {
          await secureStorage.clearCredentials();
        } catch (err) {
          credentialDeleteError = err;
        }

        let offlineCleanupError: unknown = null;
        if (prevAccountId && offlineDbAdapter.isNativeAvailable()) {
          try {
            await offlineService.clearAccountData(prevAccountId);
          } catch (err) {
            offlineCleanupError = err;
          }
        }

        if (offlineCleanupError && gen === sessionGeneration) {
          const msg =
            'Logout offline cleanup failed: SQLite account records could not be purged.';
          console.error('[Session]', msg, { offlineCleanupError });
          set({ lastSignOutPersistenceError: msg });
        }

        if (markerWriteError && credentialDeleteError && gen === sessionGeneration) {
          const message =
            'Logout persistence failed: both logout tombstone write and credential deletion failed. Server-side token revocation is required for full invalidation.';
          console.error('[Session]', message, { markerWriteError, credentialDeleteError });
          set({ lastSignOutPersistenceError: message });
        }
      });
    },

    bumpPermissionGeneration: () => {
      const { queryClient } = require('@/core/query/client');
      queryClient.clear();
      set((state) => ({ permissionGeneration: state.permissionGeneration + 1 }));
    },

    can: (capability: string, scopeType?: ScopeType, scopeId?: string) => {
      const state = get();
      return hasScopedCapability(state.roleAssignments, capability, scopeType, scopeId, state.organisationId);
    },
  };
});

apiClient.setUnauthorizedHandler(() => useSessionStore.getState().refreshAccessToken());

export const sessionService = {
  getSessionGeneration: () => sessionGeneration,
  getWorkspaceGeneration: () => workspaceGeneration,
  authenticateAndUnlockWithBiometrics: async (
    promptMessage: string = 'Unlock SCIPL Office'
  ): Promise<{ success: boolean; error?: string }> => {
    const initialState = useSessionStore.getState();
    if (!initialState.isAuthenticated || !initialState.user) {
      return { success: false, error: 'No active authenticated session to unlock.' };
    }

    const startGen = sessionGeneration;
    const startUserId = initialState.user.userId;
    const startLockInstanceId = initialState.lockInstanceId;

    const isAvailable = await biometricAdapter.isAvailable();
    if (!isAvailable) {
      return {
        success: false,
        error: 'Biometric authentication is unavailable or not enrolled on this device.',
      };
    }

    const result = await biometricAdapter.authenticate(promptMessage);

    const currentState = useSessionStore.getState();
    if (
      sessionGeneration !== startGen ||
      !currentState.isAuthenticated ||
      !currentState.user ||
      currentState.user.userId !== startUserId ||
      currentState.lockInstanceId !== startLockInstanceId
    ) {
      return { success: false, error: 'Session or lock state changed during authentication.' };
    }

    if (!result.success) {
      return {
        success: false,
        error: result.error || 'Biometric authentication failed.',
      };
    }

    if (currentState.isLocked) {
      useSessionStore.setState({ isLocked: false });
      if (offlineDbAdapter.isNativeAvailable()) {
        try {
          await useSyncStore
            .getState()
            .restoreFromOfflineDb(currentState.user.userId, currentState.activeWorkspaceId);
          await attachmentService.cleanupAbandonedFiles();
        } catch {
          // Preserve unrecovered attachments if offline DB recovery fails
        }
      }
    }
    return { success: true };
  },
  getActiveWorkspace: () => {
    const state = useSessionStore.getState();
    return state.workspaces.find((w) => w.workspaceId === state.activeWorkspaceId) || state.workspaces[0];
  },
  hasCapability: (cap: string) => useSessionStore.getState().can(cap),
  switchWorkspace: (workspaceId: string) => useSessionStore.getState().selectWorkspace(workspaceId),
  lock: () => useSessionStore.getState().lockApp(),
  refresh: () => useSessionStore.getState().refreshAccessToken(),
};
