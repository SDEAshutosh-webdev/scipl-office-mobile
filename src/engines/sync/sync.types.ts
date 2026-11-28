export type OutboxStatus = 'Pending' | 'Syncing' | 'Failed' | 'Conflict';

export interface OutboxItem {
  id: string;
  idempotencyKey: string;
  workspaceId: string;
  endpoint: string;
  payload: any;
  status: OutboxStatus;
  attempts: number;
  createdAtUtc: string;
  errorMessage?: string;
}

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  outbox: OutboxItem[];
  pendingCount: number;
  enqueueMutation: (endpoint: string, payload: any, workspaceId: string) => Promise<OutboxItem>;
  drainOutbox: () => Promise<{ succeeded: number; failed: number }>;
  setOnlineStatus: (online: boolean) => void;
  clearOutbox: () => void;
}
