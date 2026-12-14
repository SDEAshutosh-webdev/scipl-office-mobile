export type OutboxStatus = 'Pending' | 'Syncing' | 'Failed' | 'Conflict' | 'DeadLetter' | 'Quarantined';

export interface OutboxItem {
  id: string;
  idempotencyKey: string;
  accountId?: string;
  workspaceId: string;
  endpoint: string;
  payload: any;
  headers?: Record<string, string>;
  attachmentUris?: string[];
  status: OutboxStatus;
  attempts: number;
  nextRetryAtMs?: number;
  createdAtUtc: string;
  errorMessage?: string;
}

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  backendReplayApproved: boolean;
  outbox: OutboxItem[];
  pendingCount: number;
  setBackendReplayApproved: (approved: boolean) => void;
  enqueueMutation: (
    endpoint: string,
    payload: any,
    workspaceId: string,
    headers?: Record<string, string>,
    attachmentUris?: string[]
  ) => Promise<OutboxItem>;
  drainOutbox: (options?: { ignoreBackoff?: boolean }) => Promise<{ succeeded: number; failed: number }>;
  restoreFromOfflineDb: (accountId: string, workspaceId: string) => Promise<void>;
  setOnlineStatus: (online: boolean) => void;
  clearOutbox: () => void;
}
