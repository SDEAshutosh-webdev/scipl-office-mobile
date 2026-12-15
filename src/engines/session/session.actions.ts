import { UnifiedUserProfile, validateUnifiedUserProfile } from '@/contracts/unifiedProfile';
import { apiClient } from '@/core/api/client';
import { queryClient } from '@/core/query/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { attachmentService } from '../attachments/attachment.service';
import { useFeedbackStore } from '../feedback/feedback.service';
import { usePreferencesStore } from '../preferences/preferences.service';
import { notificationEngine, useNotificationStore } from '../notifications/notification.service';
import { realtimeService } from '../realtime/realtime.service';
import { useSyncStore } from '../sync/sync.service';
import { voiceService } from '../voice/voice.service';
import { buildStoredSessionPayload, enqueuePersistence } from './session.persistence';
import { detectProfileRevocations } from './session.revocation';
import { RestoreErrorKind, SessionState, StartupStatus } from './session.types';

export interface InvalidateSessionOptions {
  hasRestoredCredentials: boolean;
  isRestoring?: boolean;
  startupStatus?: StartupStatus;
  restoreErrorKind?: RestoreErrorKind;
  restoreErrorMessage?: string | null;
  clearQueryCache?: boolean;
  resetLastSignOutError?: boolean;
}

export async function runInvalidateSessionImmediate(
  gen: number,
  options: InvalidateSessionOptions,
  getSessionGeneration: () => number,
  getState: () => SessionState,
  setState: (partial: Partial<SessionState>) => void
): Promise<boolean> {
  if (gen !== getSessionGeneration()) return false;
  apiClient.setToken(null);
  apiClient.setOrganisation(null);
  apiClient.setActiveUserId(undefined);
  apiClient.cancelOrganisationRequests();
  realtimeService.disconnect();
  attachmentService.clear();
  useSyncStore.getState().clearOutbox();
  useNotificationStore.getState().setUnreadCount(0);
  notificationEngine.resetForSessionChange();
  useFeedbackStore.getState().resetOnSessionChange();
  usePreferencesStore.getState().syncScope(null, null);
  void voiceService.cancelAndCleanupOnLifecycleBoundary();

  setState({
    isAuthenticated: false,
    sessionSource: null,
    accountId: '',
    employeeId: '',
    organisationId: '',
    roleAssignments: [],
    memberships: null,
    profile: null,
    permissionGeneration: getState().permissionGeneration + 1,
    hasRestoredCredentials: options.hasRestoredCredentials,
    isLocked: false,
    appLockEnabled: false,
    onboardingStep: 'completed',
    user: null,
    capabilities: [],
    ...(options.isRestoring !== undefined ? { isRestoring: options.isRestoring } : {}),
    ...(options.startupStatus !== undefined ? { startupStatus: options.startupStatus } : {}),
    ...(options.restoreErrorKind !== undefined ? { restoreErrorKind: options.restoreErrorKind } : {}),
    ...(options.restoreErrorMessage !== undefined ? { restoreErrorMessage: options.restoreErrorMessage } : {}),
    ...(options.resetLastSignOutError ? { lastSignOutPersistenceError: null } : {}),
  });

  if (options.clearQueryCache !== false) {
    useNotificationStore.getState().setUnreadCount(0);
    await queryClient.cancelQueries();
    if (gen !== getSessionGeneration()) return false;
    queryClient.clear();
  }
  return gen === getSessionGeneration();
}

export async function runReplaceProfile(
  profile: UnifiedUserProfile,
  getSessionGeneration: () => number,
  getState: () => SessionState,
  setState: (updater: (s: SessionState) => Partial<SessionState>) => void
): Promise<void> {
  const validated = validateUnifiedUserProfile(profile);
  const state = getState();
  if (
    !state.isAuthenticated ||
    !state.user ||
    state.accountId !== validated.accountId ||
    state.employeeId !== validated.employeeId ||
    state.organisationId !== validated.organisationId
  ) {
    throw new Error('Cannot replace profile for an unauthenticated or mismatched identity.');
  }

  const { nextCapabilities, nextCapSet, hadRevocation } = detectProfileRevocations(
    state.capabilities,
    state.roleAssignments,
    state.memberships,
    validated
  );

  apiClient.setOrganisation(validated.organisationId);
  setState((s) => ({
    organisationId: validated.organisationId,
    roleAssignments: [...validated.roleAssignments],
    memberships: validated.memberships,
    profile: validated,
    capabilities: nextCapabilities,
    permissionGeneration: s.permissionGeneration + 1,
    user: s.user
      ? { ...s.user, organisationId: validated.organisationId, name: validated.displayName }
      : null,
  }));

  const hasNotifPerm = [
    'notifications.view',
    'notifications.read',
    'alerts.view',
    'notifications.manage',
  ].some((cap) => nextCapSet.has(cap));
  if (!hasNotifPerm) {
    useNotificationStore.getState().setUnreadCount(0);
  }

  await queryClient.cancelQueries();
  if (hadRevocation) {
    queryClient.removeQueries();
  } else {
    await queryClient.invalidateQueries();
  }

  const gen = getSessionGeneration();
  await enqueuePersistence(async () => {
    if (gen !== getSessionGeneration()) return;
    const current = getState();
    if (!current.isAuthenticated || current.accountId !== validated.accountId) return;
    const existingSession = await secureStorage.getSessionData();
    if (existingSession && existingSession.accountId === validated.accountId) {
      await secureStorage.saveSessionData({
        ...existingSession,
        ...buildStoredSessionPayload(validated),
      });
    }
  });
}
