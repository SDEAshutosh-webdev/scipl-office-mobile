import { create } from 'zustand';
import { OutboxItem, SyncState } from './sync.types';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { useFeedbackStore } from '../feedback/feedback.service';
import { computeBackoffDelayMs, offlineService } from '../offline/offline.service';

function getActiveAccountId(): string {
  const { useSessionStore } = require('@/engines/session/session.service');
  return useSessionStore.getState().user?.userId || 'anonymous';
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
    if (online && get().pendingCount > 0 && !get().isSyncing) {
      void get().drainOutbox();
    }
  },

  restoreFromOfflineDb: async (accountId: string, workspaceId: string) => {
    const recovered = await offlineService.recoverScopeAfterRestart(accountId, workspaceId);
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
      pendingCount: items.filter((i) => i.status === 'Pending').length,
    });
  },

  enqueueMutation: async (
    endpoint: string,
    payload: any,
    workspaceId: string,
    headers?: Record<string, string>,
    attachmentUris: string[] = []
  ) => {
    const accountId = getActiveAccountId();
    const id = `mut_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const createdAtUtc = new Date().toISOString();

    const newItem: OutboxItem = {
      id,
      idempotencyKey,
      accountId,
      workspaceId,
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
      accountId,
      workspaceId,
      endpoint,
      payload: (payload ?? {}) as Record<string, unknown>,
      headers,
      attachmentUris,
      status: 'Pending',
      attempts: 0,
      nextRetryAtMs: 0,
      createdAtUtc,
    });

    const updated = [...get().outbox, newItem];
    set({
      outbox: updated,
      pendingCount: updated.filter((i) => i.status === 'Pending').length,
    });

    if (get().isOnline && !get().isSyncing) {
      setTimeout(() => {
        void get().drainOutbox();
      }, 50);
    }

    return newItem;
  },

  drainOutbox: async (options?: { ignoreBackoff?: boolean }) => {
    const { isSyncing, isOnline, outbox, backendReplayApproved } = get();
    if (isSyncing || !isOnline) {
      return { succeeded: 0, failed: 0 };
    }
    // Never automatically replay production mutations against an unavailable/unapproved backend
    if (!appConfig.useMockApi && !backendReplayApproved) {
      return { succeeded: 0, failed: 0 };
    }

    const nowMs = Date.now();
    const activeWorkspace = apiClient.getWorkspaceId();
    const pending = outbox.filter(
      (i) =>
        (i.status === 'Pending' || i.status === 'Failed') &&
        i.workspaceId === activeWorkspace &&
        (options?.ignoreBackoff || (i.nextRetryAtMs ?? 0) <= nowMs)
    );
    if (pending.length === 0) {
      return { succeeded: 0, failed: 0 };
    }

    set({ isSyncing: true });
    let succeeded = 0;
    let failed = 0;

    for (const item of pending) {
      if (apiClient.getWorkspaceId() !== item.workspaceId) {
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

        await apiClient.post(item.endpoint, item.payload, {
          headers: {
            ...(item.headers || {}),
            'Idempotency-Key': item.idempotencyKey,
            'x-workspace-id': item.workspaceId,
          },
        });

        if (apiClient.getWorkspaceId() === item.workspaceId) {
          queryClient.invalidateQueries({ queryKey: queryKeys.tasks(item.workspaceId) });
          queryClient.invalidateQueries({ queryKey: queryKeys.home(item.workspaceId) });
        }

        await offlineService.removeOutboxItem(item.id, item.attachmentUris ?? []);

        set((state) => {
          const remaining = state.outbox.filter((i) => i.id !== item.id);
          return {
            outbox: remaining,
            pendingCount: remaining.filter((i) => i.status === 'Pending').length,
          };
        });

        succeeded++;
      } catch (err: any) {
        failed++;
        const isConflict = err?.status === 409 || err?.status === 412;
        const maxAttempts = offlineService.getMaxRetryAttempts();
        const nextStatus = isConflict
          ? 'Conflict'
          : nextAttempt >= maxAttempts
            ? 'DeadLetter'
            : 'Failed';
        const nextRetryAtMs =
          nextStatus === 'Failed' ? Date.now() + computeBackoffDelayMs(nextAttempt) : 0;
        const errMsg = err?.message || 'Network sync error';

        await offlineService.updateOutboxStatus(
          item.id,
          nextStatus,
          nextAttempt,
          nextRetryAtMs,
          errMsg
        );

        set((state) => ({
          outbox: state.outbox.map((i) =>
            i.id === item.id
              ? {
                ...i,
                status: nextStatus,
                attempts: nextAttempt,
                nextRetryAtMs,
                errorMessage: errMsg,
              }
              : i
          ),
        }));
      }
    }

    set({ isSyncing: false });

    if (succeeded > 0) {
      useFeedbackStore.getState().emit('task.assigned', {
        message: `${succeeded} offline change${succeeded > 1 ? 's' : ''} synchronized successfully.`,
      });
    }

    return { succeeded, failed };
  },

  clearOutbox: () => {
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
