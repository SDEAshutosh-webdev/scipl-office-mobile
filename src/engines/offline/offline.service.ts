import { offlineDbAdapter, SqlStatement } from '@/native/adapters/offlineDb.adapter';
import { OFFLINE_MIGRATIONS } from './offline.migrations';
import { attachmentService } from '@/engines/attachments/attachment.service';

export type OfflineOutboxStatus = 'Pending' | 'Syncing' | 'Failed' | 'Conflict' | 'DeadLetter';

export interface OfflineDraftRecord {
  id: string;
  accountId: string;
  workspaceId: string;
  kind: string;
  payload: Record<string, unknown>;
  attachmentUris: string[];
  updatedAtUtc: string;
}

export interface PersistedOutboxRecord {
  id: string;
  idempotencyKey: string;
  accountId: string;
  workspaceId: string;
  endpoint: string;
  payload: Record<string, unknown>;
  headers?: Record<string, string>;
  attachmentUris: string[];
  status: OfflineOutboxStatus;
  attempts: number;
  nextRetryAtMs: number;
  createdAtUtc: string;
  errorMessage?: string;
}

const SENSITIVE_TOKEN_KEYS = ['accessToken', 'refreshToken', 'otp', 'password', 'pin'];

function assertNoAuthTokensInPayload(payload: unknown): void {
  if (!payload || typeof payload !== 'object') return;
  const serialized = JSON.stringify(payload);
  for (const key of SENSITIVE_TOKEN_KEYS) {
    if (serialized.includes(`"${key}"`)) {
      throw new Error(`Security violation: refusing to persist "${key}" in offline SQLite storage.`);
    }
  }
}

export function computeBackoffDelayMs(attempts: number): number {
  const baseMs = 2000;
  const capMs = 5 * 60 * 1000;
  const exp = Math.min(attempts, 8);
  return Math.min(capMs, baseMs * Math.pow(2, Math.max(0, exp - 1)));
}

class OfflineService {
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private maxRetryAttempts = 5;

  public resetInitializationForTesting(): void {
    this.initialized = false;
    this.initPromise = null;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (!offlineDbAdapter.isNativeAvailable()) {
        return;
      }
      await offlineDbAdapter.executeSql(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at_utc TEXT NOT NULL
        );`
      );
      const appliedRows = await offlineDbAdapter.querySql<{ version: number }>(
        'SELECT version FROM schema_migrations ORDER BY version ASC;'
      );
      const appliedSet = new Set(appliedRows.map((r) => Number(r.version)));

      for (const migration of OFFLINE_MIGRATIONS) {
        if (appliedSet.has(migration.version)) {
          continue;
        }
        const txStatements: SqlStatement[] = [
          ...migration.statements,
          {
            sql: 'INSERT INTO schema_migrations (version, name, applied_at_utc) VALUES (?, ?, ?);',
            params: [migration.version, migration.name, new Date().toISOString()],
          },
        ];
        await offlineDbAdapter.executeTransaction(txStatements);
      }
      this.initialized = true;
    })();

    try {
      await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  public async getAppliedMigrationVersions(): Promise<number[]> {
    await this.initialize();
    if (!offlineDbAdapter.isNativeAvailable()) return [];
    const rows = await offlineDbAdapter.querySql<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC;'
    );
    return rows.map((r) => Number(r.version));
  }

  public async saveDraft(draft: Omit<OfflineDraftRecord, 'updatedAtUtc'>): Promise<OfflineDraftRecord> {
    assertNoAuthTokensInPayload(draft.payload);
    await this.initialize();
    const record: OfflineDraftRecord = {
      ...draft,
      updatedAtUtc: new Date().toISOString(),
    };
    const ownerRef = `draft:${record.id}`;
    for (const uri of record.attachmentUris) {
      attachmentService.markFileReferenced(uri, ownerRef);
    }

    if (offlineDbAdapter.isNativeAvailable()) {
      const statements: SqlStatement[] = [
        {
          sql: `INSERT OR REPLACE INTO local_drafts
            (id, account_id, workspace_id, kind, payload_json, attachment_uris_json, updated_at_utc)
            VALUES (?, ?, ?, ?, ?, ?, ?);`,
          params: [
            record.id,
            record.accountId,
            record.workspaceId,
            record.kind,
            JSON.stringify(record.payload),
            JSON.stringify(record.attachmentUris),
            record.updatedAtUtc,
          ],
        },
        {
          sql: 'DELETE FROM offline_file_refs WHERE owner_ref = ?;',
          params: [ownerRef],
        },
        ...record.attachmentUris.map((uri) => ({
          sql: `INSERT OR REPLACE INTO offline_file_refs
            (owner_ref, uri, account_id, workspace_id, created_at_utc)
            VALUES (?, ?, ?, ?, ?);`,
          params: [ownerRef, uri, record.accountId, record.workspaceId, record.updatedAtUtc],
        })),
      ];
      await offlineDbAdapter.executeTransaction(statements);
    }
    return record;
  }

  public async listDrafts(accountId: string, workspaceId: string): Promise<OfflineDraftRecord[]> {
    await this.initialize();
    if (!offlineDbAdapter.isNativeAvailable()) return [];
    const rows = await offlineDbAdapter.querySql<{
      id: string;
      account_id: string;
      workspace_id: string;
      kind: string;
      payload_json: string;
      attachment_uris_json: string;
      updated_at_utc: string;
    }>(
      `SELECT id, account_id, workspace_id, kind, payload_json, attachment_uris_json, updated_at_utc
       FROM local_drafts WHERE account_id = ? AND workspace_id = ? ORDER BY updated_at_utc DESC;`,
      [accountId, workspaceId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      workspaceId: String(r.workspace_id),
      kind: String(r.kind),
      payload: JSON.parse(String(r.payload_json)) as Record<string, unknown>,
      attachmentUris: JSON.parse(String(r.attachment_uris_json)) as string[],
      updatedAtUtc: String(r.updated_at_utc),
    }));
  }

  public async deleteDraft(id: string, accountId: string, workspaceId: string): Promise<void> {
    await this.initialize();
    const ownerRef = `draft:${id}`;
    if (offlineDbAdapter.isNativeAvailable()) {
      const existing = await offlineDbAdapter.querySql<{ attachment_uris_json: string }>(
        'SELECT attachment_uris_json FROM local_drafts WHERE id = ? AND account_id = ? AND workspace_id = ?;',
        [id, accountId, workspaceId]
      );
      if (existing.length > 0) {
        const uris = JSON.parse(String(existing[0].attachment_uris_json)) as string[];
        for (const uri of uris) {
          attachmentService.unmarkFileReferenced(uri, ownerRef);
        }
      }
      await offlineDbAdapter.executeTransaction([
        {
          sql: 'DELETE FROM local_drafts WHERE id = ? AND account_id = ? AND workspace_id = ?;',
          params: [id, accountId, workspaceId],
        },
        {
          sql: 'DELETE FROM offline_file_refs WHERE owner_ref = ? AND account_id = ? AND workspace_id = ?;',
          params: [ownerRef, accountId, workspaceId],
        },
      ]);
    }
  }

  public async persistOutboxItem(item: PersistedOutboxRecord): Promise<void> {
    assertNoAuthTokensInPayload(item.payload);
    await this.initialize();
    const ownerRef = `outbox:${item.id}`;
    for (const uri of item.attachmentUris) {
      attachmentService.markFileReferenced(uri, ownerRef);
    }
    if (!offlineDbAdapter.isNativeAvailable()) return;

    await offlineDbAdapter.executeTransaction([
      {
        sql: `INSERT OR REPLACE INTO outbox_operations
          (id, idempotency_key, account_id, workspace_id, endpoint, payload_json, headers_json, attachment_uris_json, status, attempts, next_retry_at_ms, created_at_utc, error_message)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        params: [
          item.id,
          item.idempotencyKey,
          item.accountId,
          item.workspaceId,
          item.endpoint,
          JSON.stringify(item.payload),
          item.headers ? JSON.stringify(item.headers) : null,
          JSON.stringify(item.attachmentUris),
          item.status,
          item.attempts,
          item.nextRetryAtMs,
          item.createdAtUtc,
          item.errorMessage ?? null,
        ],
      },
      ...item.attachmentUris.map((uri) => ({
        sql: `INSERT OR REPLACE INTO offline_file_refs
          (owner_ref, uri, account_id, workspace_id, created_at_utc)
          VALUES (?, ?, ?, ?, ?);`,
        params: [ownerRef, uri, item.accountId, item.workspaceId, item.createdAtUtc],
      })),
    ]);
  }

  public async updateOutboxStatus(
    id: string,
    status: OfflineOutboxStatus,
    attempts: number,
    nextRetryAtMs: number,
    errorMessage?: string
  ): Promise<void> {
    await this.initialize();
    if (!offlineDbAdapter.isNativeAvailable()) return;
    await offlineDbAdapter.executeSql(
      `UPDATE outbox_operations
       SET status = ?, attempts = ?, next_retry_at_ms = ?, error_message = ?
       WHERE id = ?;`,
      [status, attempts, nextRetryAtMs, errorMessage ?? null, id]
    );
  }

  public async removeOutboxItem(id: string, attachmentUris: string[] = []): Promise<void> {
    await this.initialize();
    const ownerRef = `outbox:${id}`;
    for (const uri of attachmentUris) {
      attachmentService.unmarkFileReferenced(uri, ownerRef);
    }
    if (!offlineDbAdapter.isNativeAvailable()) return;
    await offlineDbAdapter.executeTransaction([
      { sql: 'DELETE FROM outbox_operations WHERE id = ?;', params: [id] },
      { sql: 'DELETE FROM offline_file_refs WHERE owner_ref = ?;', params: [ownerRef] },
    ]);
  }

  public async recoverScopeAfterRestart(
    accountId: string,
    workspaceId: string
  ): Promise<PersistedOutboxRecord[]> {
    await this.initialize();
    if (!offlineDbAdapter.isNativeAvailable()) return [];

    // Any operation interrupted mid-flight ('Syncing') on process termination is safely reset to 'Pending'
    await offlineDbAdapter.executeSql(
      `UPDATE outbox_operations SET status = 'Pending'
       WHERE account_id = ? AND workspace_id = ? AND status = 'Syncing';`,
      [accountId, workspaceId]
    );

    const rows = await offlineDbAdapter.querySql<{
      id: string;
      idempotency_key: string;
      account_id: string;
      workspace_id: string;
      endpoint: string;
      payload_json: string;
      headers_json: string | null;
      attachment_uris_json: string;
      status: string;
      attempts: number;
      next_retry_at_ms: number;
      created_at_utc: string;
      error_message: string | null;
    }>(
      `SELECT * FROM outbox_operations
       WHERE account_id = ? AND workspace_id = ? ORDER BY created_at_utc ASC;`,
      [accountId, workspaceId]
    );

    const records = rows.map((r) => ({
      id: String(r.id),
      idempotencyKey: String(r.idempotency_key),
      accountId: String(r.account_id),
      workspaceId: String(r.workspace_id),
      endpoint: String(r.endpoint),
      payload: JSON.parse(String(r.payload_json)) as Record<string, unknown>,
      headers: r.headers_json ? (JSON.parse(String(r.headers_json)) as Record<string, string>) : undefined,
      attachmentUris: JSON.parse(String(r.attachment_uris_json)) as string[],
      status: String(r.status) as OfflineOutboxStatus,
      attempts: Number(r.attempts),
      nextRetryAtMs: Number(r.next_retry_at_ms),
      createdAtUtc: String(r.created_at_utc),
      errorMessage: r.error_message ? String(r.error_message) : undefined,
    }));

    // Re-register file references so attachment cleanup never deletes files owned by recovered drafts/outbox
    for (const rec of records) {
      for (const uri of rec.attachmentUris) {
        attachmentService.markFileReferenced(uri, `outbox:${rec.id}`);
      }
    }
    const drafts = await this.listDrafts(accountId, workspaceId);
    for (const d of drafts) {
      for (const uri of d.attachmentUris) {
        attachmentService.markFileReferenced(uri, `draft:${d.id}`);
      }
    }
    return records;
  }

  public async clearAccountData(accountId: string): Promise<void> {
    await this.initialize();
    if (!offlineDbAdapter.isNativeAvailable()) return;
    const refs = await offlineDbAdapter.querySql<{ owner_ref: string; uri: string }>(
      'SELECT owner_ref, uri FROM offline_file_refs WHERE account_id = ?;',
      [accountId]
    );
    for (const ref of refs) {
      attachmentService.unmarkFileReferenced(String(ref.uri), String(ref.owner_ref));
    }
    await offlineDbAdapter.executeTransaction([
      { sql: 'DELETE FROM local_drafts WHERE account_id = ?;', params: [accountId] },
      { sql: 'DELETE FROM outbox_operations WHERE account_id = ?;', params: [accountId] },
      { sql: 'DELETE FROM offline_file_refs WHERE account_id = ?;', params: [accountId] },
    ]);
  }

  public getMaxRetryAttempts(): number {
    return this.maxRetryAttempts;
  }
}

export const offlineService = new OfflineService();
