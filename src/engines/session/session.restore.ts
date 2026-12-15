import { Platform } from 'react-native';
import { apiClient } from '@/core/api/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';
import { attachmentService } from '../attachments/attachment.service';
import { offlineService } from '../offline/offline.service';
import { useSyncStore } from '../sync/sync.service';
import { classifyRestoreError, isDefinitiveSessionRejection } from './session.errors';
import { buildStoredSessionPayload, enqueuePersistence } from './session.persistence';
import { RestoreErrorKind, SessionState, StartupStatus } from './session.types';

export interface SessionRuntimeContext {
  getSessionGeneration: () => number;
  bumpSessionGeneration: () => number;
  nextLockInstanceId: () => number;
  getState: () => SessionState;
  setState: (partial: Partial<SessionState>) => void;
  invalidateSessionImmediate: (
    gen: number,
    options: {
      hasRestoredCredentials: boolean;
      isRestoring?: boolean;
      startupStatus?: StartupStatus;
      restoreErrorKind?: RestoreErrorKind;
      restoreErrorMessage?: string | null;
      clearQueryCache?: boolean;
      resetLastSignOutError?: boolean;
    }
  ) => Promise<boolean>;
}

let restorePromise: Promise<boolean> | null = null;
let restoringGeneration: number | null = null;
let lastRestoreRefreshError: { generation: number; error: unknown } | null = null;

export function getRestoringGeneration(): number | null {
  return restoringGeneration;
}

export function setLastRestoreRefreshError(err: unknown, generation: number | null): void {
  if (err === null) {
    if (generation === null || lastRestoreRefreshError?.generation === generation) {
      lastRestoreRefreshError = null;
    }
    return;
  }
  if (generation !== null && generation === restoringGeneration) {
    lastRestoreRefreshError = { generation, error: err };
  }
}

export async function runRestoreSession(
  ctx: SessionRuntimeContext,
  clearRefreshPromise: () => void
): Promise<boolean> {
  if (restorePromise) {
    return restorePromise;
  }

  const gen = ctx.getSessionGeneration();
  restoringGeneration = gen;
  lastRestoreRefreshError = null;
  let currentRestorePromise: Promise<boolean> | null = null;

  currentRestorePromise = (async () => {
    ctx.setState({
      isRestoring: true,
      startupStatus: 'restoring',
      restoreErrorKind: null,
      restoreErrorMessage: null,
    });

    const failClosed = async (
      hasRestoredCredentials: boolean,
      clearStoredCredentials: boolean,
      recovery?: { kind: Exclude<RestoreErrorKind, null>; message: string | null }
    ): Promise<false> => {
      if (gen !== ctx.getSessionGeneration()) {
        return false;
      }
      const nextGen = ctx.bumpSessionGeneration();
      clearRefreshPromise();
      await ctx.invalidateSessionImmediate(nextGen, {
        hasRestoredCredentials,
        isRestoring: false,
        startupStatus: recovery ? 'recovery' : 'unauthenticated',
        restoreErrorKind: recovery ? recovery.kind : null,
        restoreErrorMessage: recovery ? recovery.message : null,
      });

      if (clearStoredCredentials) {
        await enqueuePersistence(async () => {
          if (nextGen === ctx.getSessionGeneration()) {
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

      let appLockEnabled = false;
      let data: Awaited<ReturnType<typeof secureStorage.getSessionData>> = null;
      let accessToken: string | null = null;
      let refreshToken: string | null = null;

      try {
        data = await secureStorage.getSessionData();
        accessToken = await secureStorage.getAccessToken();
        refreshToken = await secureStorage.getRefreshToken();
        if (Platform.OS !== 'web' && data?.accountId) {
          appLockEnabled = await secureStorage.isAppLockEnabled(data.accountId);
        }
      } catch (storageErr) {
        const classified = classifyRestoreError(storageErr);
        return await failClosed(false, false, { kind: 'storage', message: classified.message });
      }

      if (gen !== ctx.getSessionGeneration()) {
        return false;
      }

      if (data && accessToken && refreshToken) {
        const shouldLockOnRestore = Platform.OS !== 'web' && appLockEnabled;
        const nextLockId = shouldLockOnRestore
          ? ctx.nextLockInstanceId()
          : ctx.getState().lockInstanceId;

        if (gen !== ctx.getSessionGeneration()) {
          return false;
        }

        apiClient.setToken(accessToken);
        apiClient.setActiveUserId(data.accountId);
        apiClient.setOrganisation(data.organisationId);
        ctx.setState({
          isAuthenticated: false,
          sessionSource: null,
          hasRestoredCredentials: true,
          isLocked: shouldLockOnRestore,
          appLockEnabled,
          lockInstanceId: nextLockId,
          user: null,
          profile: null,
          capabilities: [],
          isRestoring: true,
          startupStatus: 'restoring',
          restoreErrorKind: null,
          restoreErrorMessage: null,
        });

        try {
          const profile = await authRepository.fetchProfileWithToken();
          if (gen !== ctx.getSessionGeneration()) {
            return false;
          }

          if (
            profile.accountId !== data.accountId ||
            profile.employeeId !== data.employeeId ||
            profile.organisationId !== data.organisationId
          ) {
            return await failClosed(false, true);
          }

          const latestAccessToken = (await secureStorage.getAccessToken()) || accessToken;
          const latestRefreshToken = (await secureStorage.getRefreshToken()) || refreshToken;
          if (gen !== ctx.getSessionGeneration()) {
            return false;
          }

          await enqueuePersistence(async () => {
            if (gen === ctx.getSessionGeneration()) {
              await secureStorage.saveSessionData(buildStoredSessionPayload(profile));
            }
          });
          if (gen !== ctx.getSessionGeneration()) {
            return false;
          }

          apiClient.setToken(latestAccessToken);
          apiClient.setActiveUserId(profile.accountId);
          apiClient.setOrganisation(profile.organisationId);

          ctx.setState({
            isAuthenticated: true,
            sessionSource: 'real',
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
              accessToken: latestAccessToken,
              refreshToken: latestRefreshToken,
            },
            capabilities: profile.effectiveCapabilities,
            isRestoring: false,
            startupStatus: 'authenticated',
            onboardingStep: 'completed',
            restoreErrorKind: null,
            restoreErrorMessage: null,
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
        } catch (err) {
          const restoreErrState = lastRestoreRefreshError as { generation: number; error: unknown } | null;
          const scopedErr = restoreErrState?.generation === gen ? restoreErrState.error : null;
          const effectiveErr = scopedErr ?? err;
          if (isDefinitiveSessionRejection(effectiveErr)) {
            return await failClosed(false, true);
          }
          return await failClosed(true, false, classifyRestoreError(effectiveErr));
        }
      }

      return await failClosed(false, Boolean(data || accessToken || refreshToken));
    } catch (err) {
      return await failClosed(false, false, classifyRestoreError(err));
    } finally {
      if (restoringGeneration === gen) {
        restoringGeneration = null;
      }
      if (restorePromise === currentRestorePromise) {
        restorePromise = null;
      }
    }
  })();

  restorePromise = currentRestorePromise;
  return currentRestorePromise;
}
