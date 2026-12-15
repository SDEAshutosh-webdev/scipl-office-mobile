import { useEffect } from 'react';
import { AppState } from 'react-native';
import { apiClient } from '@/core/api/client';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { sessionService, useSessionStore } from './session.service';

const MIN_INTERVAL_MS = 60_000;
let lastRefreshAtMs = 0;

/**
 * Re-reads the user's role and screen permissions from the server and applies them only
 * when something changed, so access revoked by an admin disappears without a new login.
 */
export async function refreshPermissions(nowMs: number = Date.now()): Promise<boolean> {
  const state = useSessionStore.getState();
  if (!state.isAuthenticated || state.isLocked || nowMs - lastRefreshAtMs < MIN_INTERVAL_MS) {
    return false;
  }
  lastRefreshAtMs = nowMs;
  const generation = sessionService.getSessionGeneration();
  try {
    const fresh = await authRepository.fetchProfileWithToken();
    const current = useSessionStore.getState();
    if (
      sessionService.getSessionGeneration() !== generation ||
      !current.isAuthenticated ||
      JSON.stringify(current.profile) === JSON.stringify(fresh)
    ) {
      return false;
    }
    await current.replaceProfile(fresh);
    return true;
  } catch {
    // Offline or rejected: keep the current permissions; the API client handles expired sessions.
    return false;
  }
}

export function resetPermissionRefreshForTesting(): void {
  lastRefreshAtMs = 0;
}

/** Refreshes permissions when the app returns to the foreground or the server answers 403. */
export function usePermissionRefresh(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refreshPermissions();
    });
    apiClient.setForbiddenHandler(() => void refreshPermissions());
    return () => {
      subscription.remove();
      apiClient.setForbiddenHandler(null);
    };
  }, []);
}
