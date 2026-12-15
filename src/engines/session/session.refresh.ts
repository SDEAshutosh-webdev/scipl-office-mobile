import { apiClient } from '@/core/api/client';
import { AppError } from '@/core/errors/AppError';
import { isSyntheticMockToken, secureStorage } from '@/core/storage/secureStorage';
import { i18n } from '@/i18n';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { isDefinitiveSessionRejection } from './session.errors';
import { enqueuePersistence } from './session.persistence';
import {
  getRestoringGeneration,
  SessionRuntimeContext,
  setLastRestoreRefreshError,
} from './session.restore';

let refreshPromise: Promise<string | null> | null = null;
let lastActiveRefreshError: { generation: number; error: unknown } | null = null;
let lastProfileRefreshAtMs = 0;

export function clearRefreshPromise(): void {
  refreshPromise = null;
  lastActiveRefreshError = null;
  lastProfileRefreshAtMs = 0;
}

export function getLastActiveRefreshError(expectedGeneration?: number): unknown {
  if (!lastActiveRefreshError) {
    return null;
  }
  if (
    expectedGeneration !== undefined &&
    lastActiveRefreshError.generation !== expectedGeneration
  ) {
    return null;
  }
  return lastActiveRefreshError.error;
}

export async function runRefreshAccessToken(ctx: SessionRuntimeContext): Promise<string | null> {
  const state = ctx.getState();
  const isActiveRealSession = Boolean(state.isAuthenticated && state.user);
  const isActiveRestore = Boolean(
    state.isRestoring && getRestoringGeneration() === ctx.getSessionGeneration()
  );
  if (!isActiveRealSession && !isActiveRestore) {
    return null;
  }
  if (refreshPromise) {
    return refreshPromise;
  }

  const gen = ctx.getSessionGeneration();
  lastActiveRefreshError = null;
  let currentRefreshPromise: Promise<string | null> | null = null;
  currentRefreshPromise = (async () => {
    try {
      if (await secureStorage.isMarkedLoggedOut()) {
        if (!isActiveRestore) {
          await ctx.invalidateSessionImmediate(gen, {
            hasRestoredCredentials: false,
            startupStatus: 'unauthenticated',
          });
        }
        return null;
      }
      const refreshToken = await secureStorage.getRefreshToken();
      if (gen !== ctx.getSessionGeneration()) {
        return null;
      }
      if (!refreshToken) {
        if (!isActiveRestore) {
          await ctx.getState().signOut();
        }
        return null;
      }

      const res = await authRepository.refreshToken(refreshToken);
      const newAccessToken = res.token;
      const newRefreshToken = res.refreshToken;
      if (
        !newAccessToken ||
        !newRefreshToken ||
        isSyntheticMockToken(newAccessToken) ||
        isSyntheticMockToken(newRefreshToken)
      ) {
        throw new AppError({
          title: 'Invalid Refresh Response',
          status: 401,
          detail: 'Authentication refresh returned invalid credentials.',
        });
      }

      const stateAfterPost = ctx.getState();
      const stillValidActive = Boolean(stateAfterPost.isAuthenticated && stateAfterPost.user);
      const stillValidRestore = Boolean(
        stateAfterPost.isRestoring && getRestoringGeneration() === gen
      );
      if (gen !== ctx.getSessionGeneration() || (!stillValidActive && !stillValidRestore)) {
        return null;
      }

      let persisted = false;
      let persistenceErr: unknown = null;
      await enqueuePersistence(async () => {
        if (gen !== ctx.getSessionGeneration()) {
          return;
        }
        try {
          await secureStorage.saveTokens(newAccessToken, newRefreshToken);
          persisted = true;
        } catch (storageErr) {
          persistenceErr = storageErr;
        }
      });

      if (persistenceErr) {
        if (gen === ctx.getSessionGeneration()) {
          const storageAppError = new AppError({
            title: 'Secure Storage Error',
            status: 500,
            detail: i18n.t('errors.tokenPersistenceFailed'),
          });
          if (isActiveRestore) {
            setLastRestoreRefreshError(storageAppError, gen);
          } else {
            lastActiveRefreshError = { generation: gen, error: storageAppError };
            await ctx.invalidateSessionImmediate(gen, {
              hasRestoredCredentials: false,
              isRestoring: false,
              startupStatus: 'recovery',
              restoreErrorKind: 'storage',
              restoreErrorMessage: i18n.t('errors.tokenPersistenceFailed'),
            });
          }
        }
        return null;
      }

      const stateAfterPersist = ctx.getState();
      const afterActive = Boolean(stateAfterPersist.isAuthenticated && stateAfterPersist.user);
      const afterRestore = Boolean(
        stateAfterPersist.isRestoring && getRestoringGeneration() === gen
      );
      if (!persisted || gen !== ctx.getSessionGeneration() || (!afterActive && !afterRestore)) {
        return null;
      }

      apiClient.setToken(newAccessToken);

      if (afterActive && stateAfterPersist.user) {
        ctx.setState({
          user: {
            ...stateAfterPersist.user,
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
          },
        });
        const nowMs = Date.now();
        if (nowMs - lastProfileRefreshAtMs > 60_000) {
          lastProfileRefreshAtMs = nowMs;
          void authRepository
            .fetchProfileWithToken(newAccessToken)
            .then((freshProfile) => {
              if (gen === ctx.getSessionGeneration() && ctx.getState().isAuthenticated) {
                return ctx.getState().replaceProfile(freshProfile);
              }
              return undefined;
            })
            .catch(() => undefined);
        }
      }

      setLastRestoreRefreshError(null, gen);
      const currentRefreshErr = lastActiveRefreshError as { generation: number; error: unknown } | null;
      if (currentRefreshErr?.generation === gen) {
        lastActiveRefreshError = null;
      }
      return newAccessToken;
    } catch (err) {
      if (isActiveRestore) {
        setLastRestoreRefreshError(err, gen);
        return null;
      }
      if (isDefinitiveSessionRejection(err)) {
        if (gen === ctx.getSessionGeneration()) {
          await ctx.getState().signOut();
        }
        return null;
      }
      if (gen === ctx.getSessionGeneration()) {
        lastActiveRefreshError = { generation: gen, error: err };
      }
      return null;
    } finally {
      if (refreshPromise === currentRefreshPromise) {
        refreshPromise = null;
      }
    }
  })();

  refreshPromise = currentRefreshPromise;
  return currentRefreshPromise;
}
