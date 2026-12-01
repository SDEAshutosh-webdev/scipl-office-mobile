import { create } from 'zustand';
import {
  UnifiedUserProfile,
  validateUnifiedUserProfile,
} from '@/contracts/unifiedProfile';
import {
  ScopeType,
  ScopedRoleAssignment,
  OrganisationalMemberships,
  hasAnyCapability,
  canAccessResource,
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
  accountId: string;
  employeeId: string;
  organisationId: string;
  name: string;
  phone: string;
  accessToken: string;
  refreshToken: string;
}

export interface SessionCredentials {
  accessToken: string;
  refreshToken: string;
  source?: 'mock' | 'real';
}

interface SessionState {
  isAuthenticated: boolean;
  hasRestoredCredentials: boolean;
  isLocked: boolean;
  appLockEnabled: boolean;
  lockInstanceId: number;
  isRestoring: boolean;
  accountId: string;
  employeeId: string;
  organisationId: string;
  permissionGeneration: number;
  roleAssignments: ScopedRoleAssignment[];
  memberships: OrganisationalMemberships | null;
  profile: UnifiedUserProfile | null;
  user: UserSession | null;
  capabilities: string[];
  lastSignOutPersistenceError: string | null;
  activateSession: (credentials: SessionCredentials, profile: UnifiedUserProfile) => Promise<void>;
  restoreSession: () => Promise<boolean>;
  refreshAccessToken: () => Promise<string | null>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  lockApp: () => void;
  signOut: () => Promise<void>;
  replaceProfile: (profile: UnifiedUserProfile) => Promise<void>;
  bumpPermissionGeneration: () => void;
  canSee: (capability: string) => boolean;
  canAccess: (
    capability: string,
    scopeType: ScopeType,
    scopeId?: string | null,
    targetOrganisationId?: string | null
  ) => boolean;
}

// Single-flight refresh and restore mutexes to prevent duplicate concurrent operations
let refreshPromise: Promise<string | null> | null = null;
let restorePromise: Promise<boolean> | null = null;
// Monotonic generation counters to fence off stale async login/logout/refresh/restore ops
let sessionGeneration = 0;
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
    apiClient.setOrganisation(null);
    apiClient.setActiveUserId(undefined);
    apiClient.setAuthContext(null);
    apiClient.cancelOrganisationRequests();
    realtimeService.disconnect();
    attachmentService.clear();
    useSyncStore.getState().clearOutbox();
    useNotificationStore.getState().setUnreadCount(0);
    notificationEngine.resetForSessionChange();
    useFeedbackStore.getState().resetOnSessionChange();
    void voiceService.cancelAndCleanupOnLifecycleBoundary();

    set({
      isAuthenticated: false,
      accountId: '',
      employeeId: '',
      organisationId: '',
      roleAssignments: [],
      memberships: null,
      profile: null,
      permissionGeneration: get().permissionGeneration + 1,
      hasRestoredCredentials: options.hasRestoredCredentials,
      isLocked: false,
      user: null,
      capabilities: [],
      ...(options.isRestoring !== undefined ? { isRestoring: options.isRestoring } : {}),
      ...(options.resetLastSignOutError ? { lastSignOutPersistenceError: null } : {}),
    });

    if (options.clearQueryCache !== false) {
      useNotificationStore.getState().setUnreadCount(0);
      await queryClient.cancelQueries();
      if (gen !== sessionGeneration) {
        return false;
      }
      queryClient.clear();
    }
    return gen === sessionGeneration;
  };

  return {
    isAuthenticated: false,
    hasRestoredCredentials: false,
    isLocked: false,
    appLockEnabled: true,
    lockInstanceId: 0,
    isRestoring: false,
    accountId: '',
    employeeId: '',
    organisationId: '',
    permissionGeneration: 0,
    roleAssignments: [],
    memberships: null,
    profile: null,
    user: null,
    capabilities: [],
    lastSignOutPersistenceError: null,

    activateSession: async (credentials, rawProfile) => {
      if (
        !appConfig.useMockApi &&
        (isSyntheticMockToken(credentials.accessToken) || isSyntheticMockToken(credentials.refreshToken))
      ) {
        throw new Error('Synthetic mock credentials are rejected in real/release mode.');
      }
      const profile = validateUnifiedUserProfile(rawProfile);
      const gen = ++sessionGeneration;
      refreshPromise = null;

      const stillCurrent = await invalidateSessionImmediate(gen, {
        hasRestoredCredentials: false,
        resetLastSignOutError: true,
      });
      if (!stillCurrent) {
        return;
      }

      const source = credentials.source ?? (appConfig.useMockApi ? 'mock' : 'real');

      await enqueuePersistence(async () => {
        if (gen !== sessionGeneration) {
          return;
        }
        await secureStorage.markLoggedOut();
        await secureStorage.clearCredentials();
        await secureStorage.saveTokens(credentials.accessToken, credentials.refreshToken);
        await secureStorage.saveSessionData({
          accountId: profile.accountId,
          employeeId: profile.employeeId,
          organisationId: profile.organisationId,
          displayName: profile.displayName,
          phone: profile.phone,
          designation: profile.designation,
          source,
          roleAssignments: profile.roleAssignments,
          memberships: profile.memberships,
          effectiveCapabilities: profile.effectiveCapabilities,
          permissionVersion: profile.permissionVersion,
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
      apiClient.setToken(credentials.accessToken);
      apiClient.setActiveUserId(profile.accountId);
      apiClient.setOrganisation(profile.organisationId);
      apiClient.setAuthContext({
        userId: profile.accountId,
        employeeId: profile.employeeId,
        displayName: profile.displayName,
        designation: profile.designation,
        organisationId: profile.organisationId,
        roleAssignments: profile.roleAssignments,
        memberships: profile.memberships,
      });

      const sessionUser: UserSession = {
        userId: profile.employeeId,
        accountId: profile.accountId,
        employeeId: profile.employeeId,
        organisationId: profile.organisationId,
        name: profile.displayName,
        phone: profile.phone ?? '',
        accessToken: credentials.accessToken,
        refreshToken: credentials.refreshToken,
      };

      set({
        isAuthenticated: true,
        hasRestoredCredentials: true,
        isLocked: false,
        accountId: profile.accountId,
        employeeId: profile.employeeId,
        organisationId: profile.organisationId,
        roleAssignments: profile.roleAssignments,
        memberships: profile.memberships,
        profile,
        user: sessionUser,
        capabilities: profile.effectiveCapabilities,
        lastSignOutPersistenceError: null,
      });

      if (offlineDbAdapter.isNativeAvailable()) {
        try {
          await useSyncStore.getState().restoreFromOfflineDb(profile.accountId, profile.organisationId);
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
              apiClient.setActiveUserId(data.accountId);
              apiClient.setOrganisation(data.organisationId);
              apiClient.setAuthContext({
                userId: data.accountId,
                employeeId: data.employeeId,
                organisationId: data.organisationId,
                roleAssignments: data.roleAssignments ?? [],
                memberships: data.memberships ?? null,
              });

              // Validate mock token (including expiry after cold-start registry loss) via /me
              let serverProfile: UnifiedUserProfile;
              try {
                const rawProfile = await apiClient.get<UnifiedUserProfile>('/me');
                serverProfile = validateUnifiedUserProfile(rawProfile);
              } catch {
                return await failClosed(false, true);
              }

              if (gen !== sessionGeneration) {
                return false;
              }
              if (
                serverProfile.accountId !== data.accountId ||
                serverProfile.employeeId !== data.employeeId ||
                serverProfile.organisationId !== data.organisationId
              ) {
                return await failClosed(false, true);
              }

              // Gate A4: Use validated server/profile authority; never override with stale persisted roles/capabilities.
              const restoredProfile: UnifiedUserProfile = serverProfile;
              apiClient.setAuthContext({
                userId: restoredProfile.accountId,
                employeeId: restoredProfile.employeeId,
                displayName: restoredProfile.displayName,
                designation: restoredProfile.designation,
                organisationId: restoredProfile.organisationId,
                roleAssignments: restoredProfile.roleAssignments,
                memberships: restoredProfile.memberships,
              });

              set({
                isAuthenticated: true,
                hasRestoredCredentials: true,
                isLocked: shouldLockOnRestore,
                appLockEnabled,
                lockInstanceId: nextLockId,
                accountId: restoredProfile.accountId,
                employeeId: restoredProfile.employeeId,
                organisationId: restoredProfile.organisationId,
                roleAssignments: restoredProfile.roleAssignments,
                memberships: restoredProfile.memberships,
                profile: restoredProfile,
                user: {
                  userId: restoredProfile.employeeId,
                  accountId: restoredProfile.accountId,
                  employeeId: restoredProfile.employeeId,
                  organisationId: restoredProfile.organisationId,
                  name: restoredProfile.displayName,
                  phone: restoredProfile.phone ?? '',
                  accessToken,
                  refreshToken: refreshToken || '',
                },
                capabilities: restoredProfile.effectiveCapabilities,
                isRestoring: false,
              });
              if (gen === sessionGeneration) {
                await offlineService.initialize().catch(() => undefined);
                await useSyncStore.getState().restoreFromOfflineDb(restoredProfile.accountId, restoredProfile.organisationId).catch(() => undefined);
              }
              return true;
            }

            // Real API mode: credential restoration does NOT grant authentication without server validation.
            apiClient.setToken(accessToken);
            apiClient.setActiveUserId(data.accountId);
            apiClient.setOrganisation(data.organisationId);
            set({
              isAuthenticated: false,
              hasRestoredCredentials: true,
              isLocked: shouldLockOnRestore,
              appLockEnabled,
              lockInstanceId: nextLockId,
              user: null,
              profile: null,
              capabilities: [],
              isRestoring: false,
            });

            try {
              const rawProfile = await apiClient.get<unknown>('/me');
              if (gen !== sessionGeneration) {
                return false;
              }
              const profile = validateUnifiedUserProfile(rawProfile);

              // G2.1 — Identity check: server profile must match the stored credentials.
              // A mismatch (e.g. token replayed for a different account) is a security violation.
              if (
                profile.accountId !== data.accountId ||
                profile.employeeId !== data.employeeId ||
                profile.organisationId !== data.organisationId
              ) {
                return await failClosed(false, true);
              }

              apiClient.setActiveUserId(profile.accountId);
              apiClient.setOrganisation(profile.organisationId);
              apiClient.setAuthContext({
                userId: profile.accountId,
                employeeId: profile.employeeId,
                displayName: profile.displayName,
                designation: profile.designation,
                organisationId: profile.organisationId,
                roleAssignments: profile.roleAssignments,
                memberships: profile.memberships,
              });

              set({
                isAuthenticated: true,
                hasRestoredCredentials: true,
                isLocked: shouldLockOnRestore,
                appLockEnabled,
                lockInstanceId: nextLockId,
                accountId: profile.accountId,
                employeeId: profile.employeeId,
                organisationId: profile.organisationId,
                roleAssignments: profile.roleAssignments,
                memberships: profile.memberships,
                profile,
                user: {
                  userId: profile.employeeId,
                  accountId: profile.accountId,
                  employeeId: profile.employeeId,
                  organisationId: profile.organisationId,
                  name: profile.displayName,
                  phone: profile.phone ?? '',
                  accessToken,
                  refreshToken: refreshToken || '',
                },
                capabilities: profile.effectiveCapabilities,
                isRestoring: false,
              });

              if (offlineDbAdapter.isNativeAvailable()) {
                try {
                  if (shouldLockOnRestore) {
                    await offlineService.recoverScopeAfterRestart(profile.accountId, profile.organisationId);
                  } else {
                    await useSyncStore.getState().restoreFromOfflineDb(profile.accountId, profile.organisationId);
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
      const prevAccountId = get().user?.accountId;
      const gen = ++sessionGeneration;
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

    replaceProfile: async (profile: UnifiedUserProfile) => {
      const validated = validateUnifiedUserProfile(profile);
      const state = get();
      if (
        !state.isAuthenticated ||
        !state.user ||
        state.accountId !== validated.accountId ||
        state.employeeId !== validated.employeeId ||
        state.organisationId !== validated.organisationId
      ) {
        throw new Error('Cannot replace profile for an unauthenticated or mismatched identity.');
      }

      const prevCapabilities = state.capabilities;
      const nextCapabilities = Array.isArray(validated.effectiveCapabilities)
        ? [...validated.effectiveCapabilities]
        : [];
      const nextCapSet = new Set(nextCapabilities);
      const capabilityRevoked = prevCapabilities.some((cap) => !nextCapSet.has(cap));

      const roleRevoked = state.roleAssignments.some((prevRole) => {
        const matchingNext = validated.roleAssignments.find(
          (nextRole) =>
            nextRole.roleCode === prevRole.roleCode &&
            nextRole.scopeType === prevRole.scopeType &&
            nextRole.scopeId === prevRole.scopeId
        );
        if (!matchingNext) {
          return true;
        }
        const nextRoleCaps = new Set(matchingNext.capabilities);
        return prevRole.capabilities.some((cap) => !nextRoleCaps.has(cap));
      });

      const prevMemberships = state.memberships;
      const nextMemberships = validated.memberships;
      const membershipRevoked = Boolean(
        prevMemberships &&
          (!nextMemberships ||
            prevMemberships.organisationId !== nextMemberships.organisationId ||
            prevMemberships.divisionIds.some((id) => !nextMemberships.divisionIds.includes(id)) ||
            prevMemberships.teamIds.some((id) => !nextMemberships.teamIds.includes(id)) ||
            prevMemberships.projectIds.some((id) => !nextMemberships.projectIds.includes(id)))
      );

      const hadRevocation = capabilityRevoked || roleRevoked || membershipRevoked;

      apiClient.setOrganisation(validated.organisationId);
      apiClient.setAuthContext({
        userId: validated.accountId,
        employeeId: validated.employeeId,
        displayName: validated.displayName,
        designation: validated.designation,
        organisationId: validated.organisationId,
        roleAssignments: validated.roleAssignments,
        memberships: validated.memberships,
      });

      set((s) => ({
        organisationId: validated.organisationId,
        roleAssignments: [...validated.roleAssignments],
        memberships: validated.memberships,
        profile: validated,
        capabilities: nextCapabilities,
        permissionGeneration: s.permissionGeneration + 1,
        user: s.user
          ? {
              ...s.user,
              organisationId: validated.organisationId,
              name: validated.displayName,
              designation: validated.designation,
            }
          : null,
      }));

      const hasNotifPerm = ['notifications.view', 'notifications.read', 'alerts.view', 'notifications.manage'].some(
        (cap) => nextCapSet.has(cap)
      );
      if (!hasNotifPerm) {
        useNotificationStore.getState().setUnreadCount(0);
      }

      await queryClient.cancelQueries();
      if (hadRevocation) {
        queryClient.removeQueries();
      } else {
        await queryClient.invalidateQueries();
      }

      const gen = sessionGeneration;
      await enqueuePersistence(async () => {
        if (gen !== sessionGeneration) {
          return;
        }
        const current = get();
        if (!current.isAuthenticated || current.accountId !== validated.accountId) {
          return;
        }
        const existingSession = await secureStorage.getSessionData();
        if (existingSession && existingSession.accountId === validated.accountId) {
          await secureStorage.saveSessionData({
            ...existingSession,
            roleAssignments: [...validated.roleAssignments],
            memberships: validated.memberships,
            effectiveCapabilities: nextCapabilities,
            permissionVersion: validated.permissionVersion,
            displayName: validated.displayName,
            designation: validated.designation,
          });
        }
      });
    },

    canSee: (capability: string) => {
      const state = get();
      return hasAnyCapability(state.roleAssignments, capability, state.organisationId);
    },

    canAccess: (
      capability: string,
      scopeType: ScopeType,
      scopeId?: string | null,
      targetOrganisationId?: string | null
    ) => {
      const state = get();
      return canAccessResource(state.roleAssignments, capability, {
        activeOrganisationId: state.organisationId,
        organisationId: targetOrganisationId ?? null,
        scopeType,
        scopeId: scopeId ?? null,
      });
    },
  };
});

apiClient.setUnauthorizedHandler(() => useSessionStore.getState().refreshAccessToken());

export const sessionService = {
  getSessionGeneration: () => sessionGeneration,
  getPermissionGeneration: () => useSessionStore.getState().permissionGeneration,
  authenticateAndUnlockWithBiometrics: async (
    promptMessage: string = 'Unlock SCIPL Office'
  ): Promise<{ success: boolean; error?: string }> => {
    const initialState = useSessionStore.getState();
    if (!initialState.isAuthenticated || !initialState.user) {
      return { success: false, error: 'No active authenticated session to unlock.' };
    }

    const startGen = sessionGeneration;
    const startAccountId = initialState.user.accountId;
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
      currentState.user.accountId !== startAccountId ||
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
            .restoreFromOfflineDb(currentState.accountId, currentState.organisationId);
          await attachmentService.cleanupAbandonedFiles();
        } catch {
          // Preserve unrecovered attachments if offline DB recovery fails
        }
      }
    }
    return { success: true };
  },
  hasCapability: (cap: string) => useSessionStore.getState().canSee(cap),
  lock: () => useSessionStore.getState().lockApp(),
  refresh: () => useSessionStore.getState().refreshAccessToken(),
};
