import { create } from 'zustand';
import { OutboxItem, OutboxStatus, SyncState } from './sync.types';
import { apiClient } from '@/core/api/client';
import { canAccessResource, hasAnyCapability, ScopeType } from '@/core/auth/authorization';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { useFeedbackStore } from '../feedback/feedback.service';
import { computeBackoffDelayMs, offlineService } from '../offline/offline.service';

interface SessionScopeSnapshot {
  accountId: string;
  organisationId: string;
  workspaceId: string;
  sessionGen: number;
  workspaceGen: number;
}

function getAuthenticatedScope(): SessionScopeSnapshot | null {
  const { useSessionStore, sessionService } = require('@/engines/session/session.service');
  const s = useSessionStore.getState();
  if (!s.isAuthenticated || !s.user || !s.organisationId || s.isLocked) {
    return null;
  }
  return {
    accountId: s.user.accountId,
    organisationId: s.organisationId,
    workspaceId: s.organisationId,
    sessionGen: sessionService.getSessionGeneration(),
    workspaceGen: sessionService.getPermissionGeneration(),
  };
}

function isSameScope(expected: SessionScopeSnapshot): boolean {
  const current = getAuthenticatedScope();
  return Boolean(
    current &&
      current.accountId === expected.accountId &&
      current.workspaceId === expected.workspaceId &&
      current.sessionGen === expected.sessionGen &&
      current.workspaceGen === expected.workspaceGen
  );
}

function isPermanentHttpError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 400 || status === 401 || status === 403 || status === 404 || status === 422;
}

function resolvePayloadScope(
  payload: Record<string, unknown> | undefined,
  organisationId: string
): { scopeType: ScopeType; scopeId: string } {
  if (payload?.projectId) {
    return { scopeType: 'project', scopeId: String(payload.projectId) };
  }
  if (payload?.teamId) {
    return { scopeType: 'team', scopeId: String(payload.teamId) };
  }
  if (payload?.divisionId) {
    return { scopeType: 'division', scopeId: String(payload.divisionId) };
  }
  return { scopeType: 'organisation', scopeId: organisationId };
}

function validateOfflineMutationReplay(
  item: OutboxItem,
  scope: SessionScopeSnapshot
): { allowed: true } | { allowed: false; reason: string } {
  const { useSessionStore } = require('@/engines/session/session.service');
  const sessionState = useSessionStore.getState();
  const assignments = sessionState.roleAssignments ?? [];
  const activeOrgId = sessionState.organisationId;
  const payload = item.payload as Record<string, unknown> | undefined;

  if (item.endpoint === '/tasks') {
    const { scopeType, scopeId } = resolvePayloadScope(payload, scope.organisationId);
    const permitted = canAccessResource(assignments, 'tasks.assign', {
      organisationId: scope.organisationId,
      activeOrganisationId: activeOrgId,
      scopeType,
      scopeId,
    });
    if (!permitted) {
      return {
        allowed: false,
        reason: 'Offline task creation quarantined: missing verified resource permission.',
      };
    }
    return { allowed: true };
  }

  if (/^\/tasks\/[^/]+\/comments$/.test(item.endpoint)) {
    const hasPayloadScope = Boolean(payload?.projectId || payload?.teamId || payload?.divisionId);
    const permitted = hasPayloadScope
      ? canAccessResource(assignments, 'tasks.view', {
          organisationId: scope.organisationId,
          activeOrganisationId: activeOrgId,
          ...resolvePayloadScope(payload, scope.organisationId),
        })
      : hasAnyCapability(assignments, 'tasks.view', scope.organisationId);
    if (!permitted) {
      return {
        allowed: false,
        reason: 'Offline comment quarantined: missing verified resource permission.',
      };
    }
    return { allowed: true };
  }

  if (/^\/tasks\/[^/]+\/actions$/.test(item.endpoint)) {
    const actionCode = typeof payload?.code === 'string' ? payload.code : '';
    const allowedOfflineActions = new Set(['start', 'hold', 'progress']);
    if (!allowedOfflineActions.has(actionCode)) {
      return {
        allowed: false,
        reason: `Unsupported offline task action "${actionCode}" quarantined: requires online validation.`,
      };
    }
    const hasPayloadScope = Boolean(payload?.projectId || payload?.teamId || payload?.divisionId);
    const permitted = hasPayloadScope
      ? canAccessResource(assignments, 'tasks.view', {
          organisationId: scope.organisationId,
          activeOrganisationId: activeOrgId,
          ...resolvePayloadScope(payload, scope.organisationId),
        })
      : hasAnyCapability(assignments, 'tasks.view', scope.organisationId);
    if (!permitted) {
      return {
        allowed: false,
        reason: 'Offline task action quarantined: missing verified resource permission.',
      };
    }
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: 'Unsupported offline operation quarantined: requires online validation.',
  };
}

let activeDrainPromise: Promise<{ succeeded: number; failed: number }> | null = null;
let autoDrainTimer: NodeJS.Timeout | null = null;
let retryTimer: NodeJS.Timeout | null = null;

function clearAutoDrainTimer(): void {
  if (autoDrainTimer) {
    clearTimeout(autoDrainTimer);
    autoDrainTimer = null;
  }
}

function clearRetryTimer(): void {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleNextRetry(
  scope: SessionScopeSnapshot,
  outbox: OutboxItem[],
  isOnline: boolean,
  isSyncing: boolean,
  onTrigger: () => void
): void {
  if (!isOnline || isSyncing || !isSameScope(scope)) {
    return;
  }
  const maxAttempts = offlineService.getMaxRetryAttempts();
  const eligible = outbox.filter(
    (i) =>
      (i.status === 'Pending' || (i.status === 'Failed' && i.attempts < maxAttempts)) &&
      i.accountId === scope.accountId &&
      i.workspaceId === scope.workspaceId &&
      (i.nextRetryAtMs ?? 0) > 0
  );
  if (eligible.length === 0) {
    return;
  }
  const earliestMs = Math.min(...eligible.map((i) => i.nextRetryAtMs ?? Date.now()));
  const delayMs = Math.max(10, earliestMs - Date.now());
  clearRetryTimer();
  retryTimer = setTimeout(() => {
    retryTimer = null;
    onTrigger();
  }, delayMs);
  if (typeof (retryTimer as unknown as { unref?: () => void }).unref === 'function') {
    (retryTimer as unknown as { unref: () => void }).unref();
  }
}

export const useSyncStore = create<SyncState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  backendReplayApproved: false,
  outbox: [],
  pendingCount: 0,

  setBackendReplayApproved: (approved: boolean) => {
    set({ backendReplayApproved: approved });
  },

  setOnlineStatus: (online: boolean) => {
    set({ isOnline: online });
    if (!online) {
      clearAutoDrainTimer();
      clearRetryTimer();
      return;
    }
    if (get().pendingCount > 0 && !get().isSyncing) {
      void get().drainOutbox();
    }
  },

  restoreFromOfflineDb: async (accountId: string, organisationId: string) => {
    const scope = getAuthenticatedScope();
    if (!scope || scope.accountId !== accountId || scope.organisationId !== organisationId) {
      throw new Error('Authenticated, unlocked matching scope required for offline recovery.');
    }

    const recovered = await offlineService.recoverScopeAfterRestart(accountId, organisationId);
    if (!isSameScope(scope)) {
      return;
    }

    const maxAttempts = offlineService.getMaxRetryAttempts();
    const items: OutboxItem[] = recovered.map((r) => ({
      id: r.id,
      idempotencyKey: r.idempotencyKey,
      accountId: r.accountId,
      workspaceId: r.workspaceId,
      endpoint: r.endpoint,
      payload: r.payload,
      headers: r.headers,
      attachmentUris: r.attachmentUris,
      status: r.status,
      attempts: r.attempts,
      nextRetryAtMs: r.nextRetryAtMs,
      createdAtUtc: r.createdAtUtc,
      errorMessage: r.errorMessage,
    }));
    set({
      outbox: items,
      // Count Pending AND Failed items that still have eligible retries
      pendingCount: items.filter(
        (i) => i.status === 'Pending' || (i.status === 'Failed' && i.attempts < maxAttempts)
      ).length,
    });
    scheduleNextRetry(scope, items, get().isOnline, get().isSyncing, () => {
      if (isSameScope(scope) && get().isOnline && !get().isSyncing) {
        void get().drainOutbox();
      }
    });
  },

  enqueueMutation: async (
    endpoint: string,
    payload: any,
    workspaceId: string,
    headers?: Record<string, string>,
    attachmentUris: string[] = []
  ) => {
    const scope = getAuthenticatedScope();
    if (!scope) {
      throw new Error('Authenticated, unlocked session required to queue offline mutations.');
    }
    if (scope.workspaceId !== workspaceId) {
      throw new Error('Cannot enqueue mutation for an inactive workspace.');
    }

    const id = `mut_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const createdAtUtc = new Date().toISOString();

    const newItem: OutboxItem = {
      id,
      idempotencyKey,
      accountId: scope.accountId,
      workspaceId: scope.workspaceId,
      endpoint,
      payload,
      ...(headers ? { headers } : {}),
      attachmentUris,
      status: 'Pending',
      attempts: 0,
      nextRetryAtMs: 0,
      createdAtUtc,
    };

    await offlineService.persistOutboxItem({
      id,
      idempotencyKey,
      accountId: scope.accountId,
      workspaceId: scope.workspaceId,
      organisationId: scope.organisationId,
      scopeType: 'organisation',
      scopeId: scope.organisationId,
      isLegacy: false,
      endpoint,
      payload: (payload ?? {}) as Record<string, unknown>,
      headers,
      attachmentUris,
      status: 'Pending',
      attempts: 0,
      nextRetryAtMs: 0,
      createdAtUtc,
    });

    if (!isSameScope(scope)) {
      await offlineService.removeOutboxItem(id, attachmentUris).catch(() => undefined);
      throw new Error('Offline enqueue cancelled due to session or workspace change.');
    }

    const maxAttempts = offlineService.getMaxRetryAttempts();
    const updated = [...get().outbox, newItem];
    set({
      outbox: updated,
      // Count Pending AND Failed items with eligible retries
      pendingCount: updated.filter(
        (i) => i.status === 'Pending' || (i.status === 'Failed' && i.attempts < maxAttempts)
      ).length,
    });

    if (get().isOnline && !get().isSyncing) {
      clearAutoDrainTimer();
      autoDrainTimer = setTimeout(() => {
        autoDrainTimer = null;
        if (isSameScope(scope)) {
          void get().drainOutbox();
        }
      }, 50);
      if (typeof (autoDrainTimer as unknown as { unref?: () => void }).unref === 'function') {
        (autoDrainTimer as unknown as { unref: () => void }).unref();
      }
    }

    return newItem;
  },

  drainOutbox: async (options?: { ignoreBackoff?: boolean }) => {
    clearAutoDrainTimer();
    clearRetryTimer();
    if (activeDrainPromise) {
      return activeDrainPromise;
    }

    const { isSyncing, isOnline, outbox, backendReplayApproved } = get();
    if (isSyncing || !isOnline) {
      return { succeeded: 0, failed: 0 };
    }
    // Never automatically replay production mutations against an unavailable/unapproved backend
    if (!appConfig.useMockApi && !backendReplayApproved) {
      return { succeeded: 0, failed: 0 };
    }

    const scope = getAuthenticatedScope();
    if (!scope) {
      return { succeeded: 0, failed: 0 };
    }

    const nowMs = Date.now();
    const pending = outbox.filter(
      (i) =>
        (i.status === 'Pending' || i.status === 'Failed') &&
        i.accountId === scope.accountId &&
        i.workspaceId === scope.workspaceId &&
        (options?.ignoreBackoff || (i.nextRetryAtMs ?? 0) <= nowMs)
    );
    if (pending.length === 0) {
      scheduleNextRetry(scope, outbox, isOnline, isSyncing, () => {
        if (isSameScope(scope) && get().isOnline && !get().isSyncing) {
          void get().drainOutbox();
        }
      });
      return { succeeded: 0, failed: 0 };
    }

    const runDrain = async (): Promise<{ succeeded: number; failed: number }> => {
      set({ isSyncing: true });
      let succeeded = 0;
      let failed = 0;

      try {
        for (const item of pending) {
          if (!isSameScope(scope)) {
            break;
          }

          const replayCheck = validateOfflineMutationReplay(item, scope);
          if (!replayCheck.allowed) {
            failed++;
            await offlineService
              .updateOutboxStatus(item.id, 'Quarantined', item.attempts, 0, replayCheck.reason)
              .catch(() => undefined);
            if (isSameScope(scope)) {
              set((state) => {
                const updated = state.outbox.map((i) =>
                  i.id === item.id
                    ? { ...i, status: 'Quarantined' as const, errorMessage: replayCheck.reason }
                    : i
                );
                return {
                  outbox: updated,
                  pendingCount: updated.filter(
                    (i) =>
                      i.status === 'Pending' ||
                      (i.status === 'Failed' && i.attempts < offlineService.getMaxRetryAttempts())
                  ).length,
                };
              });
            }
            continue;
          }

          const nextAttempt = item.attempts + 1;
          try {
            set((state) => ({
              outbox: state.outbox.map((i) =>
                i.id === item.id ? { ...i, status: 'Syncing', attempts: nextAttempt } : i
              ),
            }));
            await offlineService.updateOutboxStatus(item.id, 'Syncing', nextAttempt, 0);

            if (!isSameScope(scope)) {
              await offlineService
                .updateOutboxStatus(item.id, 'Pending', item.attempts, item.nextRetryAtMs ?? 0)
                .catch(() => undefined);
              break;
            }

            await apiClient.post(item.endpoint, item.payload, {
              headers: {
                ...(item.headers || {}),
                'Idempotency-Key': item.idempotencyKey,
              },
            });

            if (!isSameScope(scope)) {
              // Server committed for the prior scope; remove durable outbox item without mutating new scope UI
              await offlineService.removeOutboxItem(item.id, item.attachmentUris ?? []).catch(() => undefined);
              break;
            }

            queryClient.invalidateQueries({ queryKey: queryKeys.tasks(item.workspaceId) });
            queryClient.invalidateQueries({ queryKey: queryKeys.home(item.workspaceId) });

            await offlineService.removeOutboxItem(item.id, item.attachmentUris ?? []);

            set((state) => {
              const remaining = state.outbox.filter((i) => i.id !== item.id);
              return {
                outbox: remaining,
                pendingCount: remaining.filter((i) => i.status === 'Pending' || i.status === 'Failed').length,
              };
            });

            succeeded++;
          } catch (err: any) {
            failed++;
            const isConflict = err?.status === 409 || err?.status === 412;
            const isPermanent = isPermanentHttpError(err);
            const maxAttempts = offlineService.getMaxRetryAttempts();
            const nextStatus: OutboxStatus = isConflict
              ? 'Conflict'
              : isPermanent || nextAttempt >= maxAttempts
                ? 'DeadLetter'
                : 'Failed';
            const nextRetryAtMs =
              nextStatus === 'Failed' ? Date.now() + computeBackoffDelayMs(nextAttempt) : 0;
            const errMsg = err?.message || 'Network sync error';

            await offlineService
              .updateOutboxStatus(item.id, nextStatus, nextAttempt, nextRetryAtMs, errMsg)
              .catch(() => undefined);

            if (isSameScope(scope)) {
              set((state) => {
                const updated = state.outbox.map((i) =>
                  i.id === item.id
                    ? {
                        ...i,
                        status: nextStatus,
                        attempts: nextAttempt,
                        nextRetryAtMs,
                        errorMessage: errMsg,
                      }
                    : i
                );
                return {
                  outbox: updated,
                  pendingCount: updated.filter((i) => i.status === 'Pending' || i.status === 'Failed').length,
                };
              });
            }
          }
        }

        if (succeeded > 0 && isSameScope(scope)) {
          useFeedbackStore.getState().emit('task.assigned', {
            message: `${succeeded} offline change${succeeded > 1 ? 's' : ''} synchronized successfully.`,
          });
        }

        scheduleNextRetry(scope, get().outbox, get().isOnline, false, () => {
          if (isSameScope(scope) && get().isOnline && !get().isSyncing) {
            void get().drainOutbox();
          }
        });

        return { succeeded, failed };
      } finally {
        set({ isSyncing: false });
      }
    };

    const currentPromise = runDrain().finally(() => {
      if (activeDrainPromise === currentPromise) {
        activeDrainPromise = null;
      }
    });
    activeDrainPromise = currentPromise;
    return currentPromise;
  },

  clearOutbox: () => {
    clearAutoDrainTimer();
    clearRetryTimer();
    set({ outbox: [], pendingCount: 0 });
  },
}));

export const syncService = {
  drainQueue: () => useSyncStore.getState().drainOutbox(),
  enqueue: (
    endpoint: string,
    payload: any,
    workspaceId: string,
    headers?: Record<string, string>,
    attachmentUris?: string[]
  ) => useSyncStore.getState().enqueueMutation(endpoint, payload, workspaceId, headers, attachmentUris),
};
