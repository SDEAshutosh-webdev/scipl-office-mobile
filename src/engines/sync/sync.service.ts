import { create } from 'zustand';
import { OutboxItem, SyncState } from './sync.types';
import { apiClient } from '@/core/api/client';
import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { useFeedbackStore } from '../feedback/feedback.service';

export const useSyncStore = create<SyncState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  outbox: [],
  pendingCount: 0,

  setOnlineStatus: (online: boolean) => {
    set({ isOnline: online });
    if (online && get().pendingCount > 0 && !get().isSyncing) {
      get().drainOutbox();
    }
  },

  enqueueMutation: async (endpoint: string, payload: any, workspaceId: string) => {
    const id = `mut_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const idempotencyKey = `idemp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const newItem: OutboxItem = {
      id,
      idempotencyKey,
      workspaceId,
      endpoint,
      payload,
      status: 'Pending',
      attempts: 0,
      createdAtUtc: new Date().toISOString(),
    };

    const updated = [...get().outbox, newItem];
    set({
      outbox: updated,
      pendingCount: updated.filter((i) => i.status === 'Pending').length,
    });

    // If online, immediately attempt to drain outbox
    if (get().isOnline && !get().isSyncing) {
      setTimeout(() => {
        get().drainOutbox();
      }, 50);
    }

    return newItem;
  },

  drainOutbox: async () => {
    const { isSyncing, isOnline, outbox } = get();
    if (isSyncing || !isOnline) {
      return { succeeded: 0, failed: 0 };
    }

    const pending = outbox.filter(
      (i) =>
        (i.status === 'Pending' || i.status === 'Failed') &&
        i.workspaceId === apiClient.getWorkspaceId()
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
      try {
        // Mark as syncing
        set((state) => ({
          outbox: state.outbox.map((i) =>
            i.id === item.id ? { ...i, status: 'Syncing', attempts: i.attempts + 1 } : i
          ),
        }));

        // Execute mutation against central apiClient with idempotency key
        await apiClient.post(item.endpoint, item.payload, {
          headers: {
            'x-idempotency-key': item.idempotencyKey,
            'x-workspace-id': item.workspaceId,
          },
        });

        // Invalidate affected queries only if still in the same workspace
        if (apiClient.getWorkspaceId() === item.workspaceId) {
          queryClient.invalidateQueries({ queryKey: queryKeys.tasks(item.workspaceId) });
          queryClient.invalidateQueries({ queryKey: queryKeys.home(item.workspaceId) });
        }

        // Remove item on commit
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
        const isConflict = err.status === 409 || err.status === 412;
        set((state) => ({
          outbox: state.outbox.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  status: isConflict ? 'Conflict' : 'Failed',
                  errorMessage: err.message || 'Network sync error',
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
  enqueue: (endpoint: string, payload: any, workspaceId: string) =>
    useSyncStore.getState().enqueueMutation(endpoint, payload, workspaceId),
};
