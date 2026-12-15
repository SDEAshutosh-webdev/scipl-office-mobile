import { Platform } from 'react-native';
import { create } from 'zustand';
import { UnifiedUserProfile, validateUnifiedUserProfile } from '@/contracts/unifiedProfile';
import { hasAnyCapability, canAccessResource } from '@/core/auth/authorization';
import { apiClient } from '@/core/api/client';
import { queryClient } from '@/core/query/client';
import { secureStorage, isSyntheticMockToken } from '@/core/storage/secureStorage';
import { offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { attachmentService } from '../attachments/attachment.service';
import { useSyncStore } from '../sync/sync.service';
import { useFeedbackStore } from '../feedback/feedback.service';
import { usePreferencesStore } from '../preferences/preferences.service';
import { voiceService } from '../voice/voice.service';
import { persistNewRealSession, persistSignOutCleanup } from './session.persistence';
import {
  InvalidateSessionOptions,
  runInvalidateSessionImmediate,
  runReplaceProfile,
} from './session.actions';
import { runRestoreSession, SessionRuntimeContext } from './session.restore';
import {
  clearRefreshPromise,
  getLastActiveRefreshError,
  runRefreshAccessToken,
} from './session.refresh';
import {
  runBiometricUnlock,
  runDisableAppLock,
  runEnableAppLockWithAuth,
} from './session.unlock';
import type {
  OnboardingStep,
  RestoreErrorKind,
  SessionAuthSource,
  SessionCredentials,
  SessionState,
  StartupStatus,
  UserSession,
} from './session.types';

export type {
  OnboardingStep,
  RestoreErrorKind,
  SessionAuthSource,
  SessionCredentials,
  SessionState,
  StartupStatus,
  UserSession,
};

let sessionGeneration = 0;
let lockInstanceCounter = 0;

export const useSessionStore = create<SessionState>((set, get) => {
  const invalidateSessionImmediate = (
    gen: number,
    options: InvalidateSessionOptions
  ): Promise<boolean> =>
    runInvalidateSessionImmediate(
      gen,
      options,
      () => sessionGeneration,
      get,
      (partial) => set(partial)
    );

  const runtimeCtx: SessionRuntimeContext = {
    getSessionGeneration: () => sessionGeneration,
    bumpSessionGeneration: () => {
      const next = ++sessionGeneration;
      apiClient.setSessionGeneration(next);
      return next;
    },
    nextLockInstanceId: () => ++lockInstanceCounter,
    getState: get,
    setState: (partial) => set(partial),
    invalidateSessionImmediate,
  };

  return {
    isAuthenticated: false,
    sessionSource: null,
    hasRestoredCredentials: false,
    isLocked: false,
    appLockEnabled: false,
    onboardingStep: 'completed',
    lockInstanceId: 0,
    isRestoring: false,
    startupStatus: 'initializing',
    restoreErrorKind: null,
    restoreErrorMessage: null,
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

    activateSession: async (credentials, rawProfile, shouldCommit) => {
      if (credentials.source && credentials.source !== 'real') {
        throw new Error('Runtime mock authentication is disabled.');
      }
      if (
        !credentials.accessToken ||
        !credentials.refreshToken ||
        isSyntheticMockToken(credentials.accessToken) ||
        isSyntheticMockToken(credentials.refreshToken)
      ) {
        throw new Error('Synthetic mock credentials are rejected.');
      }
      if (shouldCommit && !shouldCommit()) {
        return false;
      }
      const profile = validateUnifiedUserProfile(rawProfile);
      const gen = ++sessionGeneration;
      apiClient.setSessionGeneration(gen);
      clearRefreshPromise();

      const stillCurrent = await invalidateSessionImmediate(gen, {
        hasRestoredCredentials: false,
        resetLastSignOutError: true,
      });
      if (!stillCurrent || (shouldCommit && !shouldCommit())) {
        return false;
      }

      let persistedAppLock = false;
      if (Platform.OS !== 'web') {
        persistedAppLock = await secureStorage.isAppLockEnabled(profile.accountId);
        if (gen !== sessionGeneration || (shouldCommit && !shouldCommit())) {
          return false;
        }
      }

      const persisted = await persistNewRealSession(
        credentials,
        profile,
        () => gen === sessionGeneration,
        shouldCommit,
        () => {
          apiClient.setToken(credentials.accessToken);
          apiClient.setActiveUserId(profile.accountId);
          apiClient.setOrganisation(profile.organisationId);
          usePreferencesStore.getState().syncScope(profile.accountId, profile.organisationId);
          set({
            isAuthenticated: true,
            sessionSource: 'real',
            hasRestoredCredentials: true,
            isLocked: false,
            appLockEnabled: persistedAppLock,
            onboardingStep: 'completed',
            isRestoring: false,
            startupStatus: 'authenticated',
            restoreErrorKind: null,
            restoreErrorMessage: null,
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
              accessToken: credentials.accessToken,
              refreshToken: credentials.refreshToken,
            },
            capabilities: profile.effectiveCapabilities,
            lastSignOutPersistenceError: null,
          });
        }
      );
      if (!persisted) {
        return false;
      }

      if (gen === sessionGeneration && offlineDbAdapter.isNativeAvailable()) {
        try {
          await useSyncStore.getState().restoreFromOfflineDb(profile.accountId, profile.organisationId);
          await attachmentService.cleanupAbandonedFiles();
        } catch {
          // Do not delete unrecovered attachments if offline DB recovery fails
        }
      }
      return true;
    },

    restoreSession: () => runRestoreSession(runtimeCtx, clearRefreshPromise),
    refreshAccessToken: () => runRefreshAccessToken(runtimeCtx),

    enableAppLockWithAuth: (promptMessage: string = 'Verify your identity to enable SCIPL Office App Lock') =>
      runEnableAppLockWithAuth(promptMessage, () => sessionGeneration, get, (partial) => set(partial)),

    disableAppLock: () =>
      runDisableAppLock(() => sessionGeneration, get, (partial) => set(partial)),

    lockApp: () => {
      if (Platform.OS === 'web') return;
      const { isAuthenticated, user, appLockEnabled } = get();
      if (!isAuthenticated || !user || !appLockEnabled) return;
      const nextLockId = ++lockInstanceCounter;
      useFeedbackStore.getState().resetOnSessionChange();
      void voiceService.cancelAndCleanupOnLifecycleBoundary();
      set({ isLocked: true, lockInstanceId: nextLockId });
    },

    signOut: async () => {
      const prevAccountId = get().user?.accountId;
      const prevRefreshToken = get().user?.refreshToken;
      const gen = ++sessionGeneration;
      apiClient.setSessionGeneration(gen);
      clearRefreshPromise();

      if (prevRefreshToken) {
        void authRepository.revokeToken(prevRefreshToken).catch(() => undefined);
      }

      await invalidateSessionImmediate(gen, {
        hasRestoredCredentials: false,
        isRestoring: false,
        startupStatus: 'unauthenticated',
        restoreErrorKind: null,
        restoreErrorMessage: null,
        resetLastSignOutError: true,
      });

      await persistSignOutCleanup(
        prevAccountId,
        () => gen === sessionGeneration,
        (msg) => set({ lastSignOutPersistenceError: msg })
      );
    },

    bumpPermissionGeneration: () => {
      queryClient.clear();
      set((state) => ({ permissionGeneration: state.permissionGeneration + 1 }));
    },

    replaceProfile: (profile: UnifiedUserProfile) =>
      runReplaceProfile(profile, () => sessionGeneration, get, (updater) => set(updater)),

    canSee: (capability: string) =>
      hasAnyCapability(get().roleAssignments, capability, get().organisationId),

    canAccess: (capability, scopeType, scopeId, targetOrganisationId) =>
      canAccessResource(get().roleAssignments, capability, {
        activeOrganisationId: get().organisationId,
        organisationId: targetOrganisationId ?? null,
        scopeType,
        scopeId: scopeId ?? null,
      }),
  };
});

apiClient.setUnauthorizedHandler(async () => {
  const startGen = sessionGeneration;
  const token = await useSessionStore.getState().refreshAccessToken();
  if (!token) {
    const refreshErr = getLastActiveRefreshError(startGen);
    if (refreshErr) {
      throw refreshErr;
    }
  }
  return token;
});

export const sessionService = {
  getSessionGeneration: () => sessionGeneration,
  getPermissionGeneration: () => useSessionStore.getState().permissionGeneration,
  authenticateAndUnlockWithBiometrics: (promptMessage: string = 'Unlock SCIPL Office') =>
    runBiometricUnlock(promptMessage, () => sessionGeneration, useSessionStore.getState, useSessionStore.setState),
  enableAppLockWithAuth: (promptMessage: string = 'Verify your identity to enable SCIPL Office App Lock') =>
    runEnableAppLockWithAuth(promptMessage, () => sessionGeneration, useSessionStore.getState, useSessionStore.setState),
  hasCapability: (cap: string) => useSessionStore.getState().canSee(cap),
  lock: () => useSessionStore.getState().lockApp(),
  refresh: () => useSessionStore.getState().refreshAccessToken(),
};
