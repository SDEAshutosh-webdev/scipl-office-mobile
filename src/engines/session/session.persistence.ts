import { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import { secureStorage } from '@/core/storage/secureStorage';
import { offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';
import { offlineService } from '../offline/offline.service';
import { SessionCredentials } from './session.types';

let persistenceQueue: Promise<void> = Promise.resolve();

export function enqueuePersistence<T>(task: () => Promise<T>): Promise<T> {
  const next = persistenceQueue.then(task, task);
  persistenceQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function buildStoredSessionPayload(profile: UnifiedUserProfile) {
  return {
    accountId: profile.accountId,
    employeeId: profile.employeeId,
    organisationId: profile.organisationId,
    displayName: profile.displayName,
    phone: profile.phone,
    designation: profile.designation,
    source: 'real' as const,
    roleAssignments: profile.roleAssignments,
    memberships: profile.memberships,
    effectiveCapabilities: profile.effectiveCapabilities,
    permissionVersion: profile.permissionVersion,
  };
}

export async function persistNewRealSession(
  credentials: SessionCredentials,
  profile: UnifiedUserProfile,
  isCurrentGeneration: () => boolean,
  shouldCommit?: () => boolean,
  onCommit?: () => void
): Promise<boolean> {
  return enqueuePersistence(async () => {
    const canCommit = () => isCurrentGeneration() && (!shouldCommit || shouldCommit());
    if (!canCommit()) {
      return false;
    }
    await secureStorage.markLoggedOut();
    await secureStorage.clearCredentials();
    try {
      await secureStorage.saveTokens(credentials.accessToken, credentials.refreshToken);
      await secureStorage.saveSessionData(buildStoredSessionPayload(profile));
      if (!canCommit()) {
        await secureStorage.markLoggedOut();
        await secureStorage.clearCredentials();
        return false;
      }
      await secureStorage.clearLogoutMarker();
    } catch (error) {
      await secureStorage.markLoggedOut().catch(() => undefined);
      await secureStorage.clearCredentials().catch(() => undefined);
      throw error;
    }

    if (!canCommit()) {
      await secureStorage.markLoggedOut();
      await secureStorage.clearCredentials();
      return false;
    }

    onCommit?.();
    return true;
  });
}

export async function persistSignOutCleanup(
  prevAccountId: string | undefined,
  isCurrentGeneration: () => boolean,
  onError: (message: string) => void
): Promise<void> {
  await enqueuePersistence(async () => {
    if (!isCurrentGeneration()) {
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

    if (offlineCleanupError && isCurrentGeneration()) {
      const msg =
        'Logout offline cleanup failed: SQLite account records could not be purged.';
      console.error('[Session]', msg, { offlineCleanupError });
      onError(msg);
    }

    if (markerWriteError && credentialDeleteError && isCurrentGeneration()) {
      const message =
        'Logout persistence failed: both logout tombstone write and credential deletion failed. Server-side token revocation is required for full invalidation.';
      console.error('[Session]', message, { markerWriteError, credentialDeleteError });
      onError(message);
    }
  });
}
