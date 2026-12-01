import { offlineDbAdapter, SqlStatement } from '@/native/adapters/offlineDb.adapter';
import { OFFLINE_MIGRATIONS } from './offline.migrations';
import { attachmentService } from '@/engines/attachments/attachment.service';

export type OfflineOutboxStatus = 'Pending' | 'Syncing' | 'Failed' | 'Conflict' | 'DeadLetter' | 'Quarantined';

export interface OfflineDraftRecord {
  id: string;
  accountId: string;
  workspaceId: string;
  organisationId?: string;
  scopeType?: string;
  scopeId?: string;
  isLegacy?: boolean;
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
  organisationId?: string;
  scopeType?: string;
  scopeId?: string;
  isLegacy?: boolean;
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

const SENSITIVE_KEY_TOKENS = [
  'accesstoken',
  'refreshtoken',
  'idtoken',
  'authtoken',
  'token',
  'authorization',
  'proxyauthorization',
  'cookie',
  'setcookie',
  'xapikey',
  'apikey',
  'secret',
  'password',
  'passcode',
  'otp',
  'pin',
  'bearer',
  'credential',
  'privatekey',
  'sessionkey',
];

const ALLOWLISTED_PERSISTED_HEADERS = new Set([
  'idempotency-key',
  'if-match',
  'content-type',
  'x-request-id',
  'accept-language',
]);

function normalizeKeyForCredentialCheck(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isSensitiveKeyName(key: string): boolean {
  const norm = normalizeKeyForCredentialCheck(key);
  return SENSITIVE_KEY_TOKENS.some((tok) => norm === tok || norm.endsWith(tok));
}

function isSensitiveStringValue(val: string): boolean {
  const trimmed = val.trim();
  if (/^(Bearer|Basic)\s+[A-Za-z0-9\-._~+/]+=*$/i.test(trimmed)) {
    return true;
  }
  // JWT-shaped 3-part base64url string
  if (/^eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}$/.test(trimmed)) {
    return true;
  }
  return false;
}

function inspectForCredentials(value: unknown, path: string, seen: WeakSet<object>): void {
  if (value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (isSensitiveStringValue(value)) {
      throw new Error(`Security violation: refusing to persist credential-like value at "${path}" in offline SQLite storage.`);
    }
    return;
  }
  if (typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);

  if (Array.isArray(value)) {
    value.forEach((item, idx) => inspectForCredentials(item, `${path}[${idx}]`, seen));
    return;
  }

  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKeyName(key)) {
      throw new Error(`Security violation: refusing to persist "${key}" in offline SQLite storage.`);
    }
    inspectForCredentials(nested, `${path}.${key}`, seen);
  }
}

export function assertNoAuthTokensInPayload(payload: unknown, headers?: Record<string, string>): void {
  const seen = new WeakSet<object>();
  inspectForCredentials(payload, 'payload', seen);
  if (headers) {
    inspectForCredentials(headers, 'headers', seen);
  }
}

export function sanitizePersistedHeaders(
  headers?: Record<string, string>
): Record<string, string> | undefined {
  if (!headers) return undefined;
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (isSensitiveKeyName(key) || isSensitiveStringValue(String(val))) {
      throw new Error(`Security violation: refusing to persist credential header "${key}" in offline SQLite storage.`);
    }
    if (ALLOWLISTED_PERSISTED_HEADERS.has(lower)) {
      result[key] = String(val);
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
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
        throw new Error('Native SQLite offline database is unavailable.');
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
    const rows = await offlineDbAdapter.querySql<{ version: number }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC;'
    );
    return rows.map((r) => Number(r.version));
  }

  public async saveDraft(draft: Omit<OfflineDraftRecord, 'updatedAtUtc'>): Promise<OfflineDraftRecord> {
    if (!draft.accountId || !draft.workspaceId) {
      throw new Error('Account and workspace scope are required to save an offline draft.');
    }
    // New ordinary drafts must carry an explicit organisationId; legacy drafts must opt in with isLegacy=true.
    const isLegacy = draft.isLegacy === true;
    if (!isLegacy && !draft.organisationId) {
      throw new Error('organisationId is required for new (non-legacy) offline draft records.');
    }
    assertNoAuthTokensInPayload(draft.payload);
    await this.initialize();

    const record: OfflineDraftRecord = {
      ...draft,
      isLegacy,
      updatedAtUtc: new Date().toISOString(),
    };
    const ownerRef = `draft:${record.id}`;

    // Query previous draft attachments so stale refs can be unmarked only after tx succeeds
    const existingRows = await offlineDbAdapter.querySql<{ attachment_uris_json: string }>(
      'SELECT attachment_uris_json FROM local_drafts WHERE id = ? AND account_id = ? AND workspace_id = ?;',
      [record.id, record.accountId, record.workspaceId]
    );
    const previousUris: string[] =
      existingRows.length > 0
        ? (JSON.parse(String(existingRows[0].attachment_uris_json)) as string[])
        : [];

    const statements: SqlStatement[] = [
      {
        sql: `INSERT OR REPLACE INTO local_drafts
          (id, account_id, workspace_id, kind, payload_json, attachment_uris_json, updated_at_utc, organisation_id, scope_type, scope_id, is_legacy)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        params: [
          record.id,
          record.accountId,
          record.workspaceId,
          record.kind,
          JSON.stringify(record.payload),
          JSON.stringify(record.attachmentUris),
          record.updatedAtUtc,
          record.organisationId ?? null,
          record.scopeType ?? null,
          record.scopeId ?? null,
          isLegacy ? 1 : 0,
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

    // Commit SQLite transaction BEFORE mutating in-memory file references, serialized with deletion
    await attachmentService.withFileLifecycleLock(async () => {
      for (const uri of record.attachmentUris) {
        if (!(await attachmentService.verifyAttachmentExists(uri))) {
          throw new Error(`Cannot persist draft reference to deleted attachment (missing): ${uri}`);
        }
      }
      await offlineDbAdapter.executeTransaction(statements);
      for (const prevUri of previousUris) {
        if (!record.attachmentUris.includes(prevUri)) {
          attachmentService.unmarkFileReferenced(prevUri, ownerRef);
        }
      }
      for (const uri of record.attachmentUris) {
        attachmentService.markFileReferenced(uri, ownerRef);
      }
    });

    return record;
  }

  /**
   * @deprecated Legacy workspace-scoped draft query; excludes unmapped/legacy records.
   * Use listDraftsByOrganisation for organisation-owned runtime flows.
   */
  public async listDrafts(accountId: string, workspaceId: string): Promise<OfflineDraftRecord[]> {
    await this.initialize();
    const rows = await offlineDbAdapter.querySql<{
      id: string;
      account_id: string;
      workspace_id: string;
      organisation_id: string | null;
      scope_type: string | null;
      scope_id: string | null;
      is_legacy: number;
      kind: string;
      payload_json: string;
      attachment_uris_json: string;
      updated_at_utc: string;
    }>(
      `SELECT id, account_id, workspace_id, organisation_id, scope_type, scope_id, is_legacy, kind, payload_json, attachment_uris_json, updated_at_utc
       FROM local_drafts
       WHERE account_id = ? AND workspace_id = ? AND organisation_id IS NOT NULL AND is_legacy = 0
       ORDER BY updated_at_utc DESC;`,
      [accountId, workspaceId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      workspaceId: String(r.workspace_id),
      organisationId: r.organisation_id ? String(r.organisation_id) : undefined,
      scopeType: r.scope_type ? String(r.scope_type) : undefined,
      scopeId: r.scope_id ? String(r.scope_id) : undefined,
      isLegacy: Number(r.is_legacy) === 1,
      kind: String(r.kind),
      payload: JSON.parse(String(r.payload_json)) as Record<string, unknown>,
      attachmentUris: JSON.parse(String(r.attachment_uris_json)) as string[],
      updatedAtUtc: String(r.updated_at_utc),
    }));
  }

  /** Query org-scoped (non-legacy) drafts for session recovery. */
  public async listDraftsByOrganisation(
    accountId: string,
    organisationId: string
  ): Promise<OfflineDraftRecord[]> {
    await this.initialize();
    const rows = await offlineDbAdapter.querySql<{
      id: string;
      account_id: string;
      workspace_id: string;
      organisation_id: string | null;
      scope_type: string | null;
      scope_id: string | null;
      is_legacy: number;
      kind: string;
      payload_json: string;
      attachment_uris_json: string;
      updated_at_utc: string;
    }>(
      `SELECT id, account_id, workspace_id, organisation_id, scope_type, scope_id, is_legacy, kind, payload_json, attachment_uris_json, updated_at_utc
       FROM local_drafts WHERE account_id = ? AND organisation_id = ? AND is_legacy = 0
       ORDER BY updated_at_utc DESC;`,
      [accountId, organisationId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      accountId: String(r.account_id),
      workspaceId: String(r.workspace_id),
      organisationId: r.organisation_id ? String(r.organisation_id) : undefined,
      scopeType: r.scope_type ? String(r.scope_type) : undefined,
      scopeId: r.scope_id ? String(r.scope_id) : undefined,
      isLegacy: Number(r.is_legacy) === 1,
      kind: String(r.kind),
      payload: JSON.parse(String(r.payload_json)) as Record<string, unknown>,
      attachmentUris: JSON.parse(String(r.attachment_uris_json)) as string[],
      updatedAtUtc: String(r.updated_at_utc),
    }));
  }

  public async deleteDraft(id: string, accountId: string, workspaceId: string): Promise<void> {
    await this.initialize();
    const ownerRef = `draft:${id}`;
    const existing = await offlineDbAdapter.querySql<{ attachment_uris_json: string }>(
      'SELECT attachment_uris_json FROM local_drafts WHERE id = ? AND account_id = ? AND workspace_id = ?;',
      [id, accountId, workspaceId]
    );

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

    if (existing.length > 0) {
      const uris = JSON.parse(String(existing[0].attachment_uris_json)) as string[];
      for (const uri of uris) {
        attachmentService.unmarkFileReferenced(uri, ownerRef);
      }
    }
  }

  public async persistOutboxItem(item: PersistedOutboxRecord): Promise<void> {
    if (!item.accountId || !item.workspaceId) {
      throw new Error('Account and workspace scope are required to persist outbox operations.');
    }
    // Enforce organisationId for new (non-legacy) outbox items
    const isLegacy = item.isLegacy !== false && !item.organisationId ? true : (item.isLegacy ?? false);
    if (!isLegacy && !item.organisationId) {
      throw new Error('organisationId is required for new (non-legacy) outbox operations.');
    }
    assertNoAuthTokensInPayload(item.payload, item.headers);
    const safeHeaders = sanitizePersistedHeaders(item.headers);
    await this.initialize();

    const ownerRef = `outbox:${item.id}`;
    await attachmentService.withFileLifecycleLock(async () => {
      for (const uri of item.attachmentUris) {
        if (!(await attachmentService.verifyAttachmentExists(uri))) {
          throw new Error(`Cannot persist outbox reference to deleted attachment (missing): ${uri}`);
        }
      }
      await offlineDbAdapter.executeTransaction([
        {
          sql: `INSERT OR REPLACE INTO outbox_operations
            (id, idempotency_key, account_id, workspace_id, endpoint, payload_json, headers_json, attachment_uris_json, status, attempts, next_retry_at_ms, created_at_utc, error_message, organisation_id, scope_type, scope_id, is_legacy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          params: [
            item.id,
            item.idempotencyKey,
            item.accountId,
            item.workspaceId,
            item.endpoint,
            JSON.stringify(item.payload),
            safeHeaders ? JSON.stringify(safeHeaders) : null,
            JSON.stringify(item.attachmentUris),
            item.status,
            item.attempts,
            item.nextRetryAtMs,
            item.createdAtUtc,
            item.errorMessage ?? null,
            item.organisationId ?? null,
            item.scopeType ?? null,
            item.scopeId ?? null,
            isLegacy ? 1 : 0,
          ],
        },
        ...item.attachmentUris.map((uri) => ({
          sql: `INSERT OR REPLACE INTO offline_file_refs
            (owner_ref, uri, account_id, workspace_id, created_at_utc)
            VALUES (?, ?, ?, ?, ?);`,
          params: [ownerRef, uri, item.accountId, item.workspaceId, item.createdAtUtc],
        })),
      ]);

      for (const uri of item.attachmentUris) {
        attachmentService.markFileReferenced(uri, ownerRef);
      }
    });
  }

  public async updateOutboxStatus(
    id: string,
    status: OfflineOutboxStatus,
    attempts: number,
    nextRetryAtMs: number,
    errorMessage?: string
  ): Promise<void> {
    await this.initialize();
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
    await offlineDbAdapter.executeTransaction([
      { sql: 'DELETE FROM outbox_operations WHERE id = ?;', params: [id] },
      { sql: 'DELETE FROM offline_file_refs WHERE owner_ref = ?;', params: [ownerRef] },
    ]);
    for (const uri of attachmentUris) {
      attachmentService.unmarkFileReferenced(uri, ownerRef);
    }
  }

  public async recoverScopeAfterRestart(
    accountId: string,
    organisationId: string
  ): Promise<PersistedOutboxRecord[]> {
    if (!accountId || !organisationId) {
      throw new Error('Account and organisation scope are required for offline recovery.');
    }
    await this.initialize();

    // Reset any operation interrupted mid-flight during process termination back to Pending.
    // Query covers both new org-scoped (is_legacy=0) and legacy records where organisation_id matches.
    await offlineDbAdapter.executeSql(
      `UPDATE outbox_operations SET status = 'Pending'
       WHERE account_id = ? AND organisation_id = ? AND is_legacy = 0 AND status = 'Syncing';`,
      [accountId, organisationId]
    );

    const rows = await offlineDbAdapter.querySql<{
      id: string;
      idempotency_key: string;
      account_id: string;
      workspace_id: string;
      organisation_id: string | null;
      scope_type: string | null;
      scope_id: string | null;
      is_legacy: number;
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
      // Only recover non-legacy records that belong to this organisation.
      // Legacy (workspace-scoped) records are quarantined and not replayed.
      `SELECT * FROM outbox_operations
       WHERE account_id = ? AND organisation_id = ? AND is_legacy = 0
       ORDER BY created_at_utc ASC;`,
      [accountId, organisationId]
    );

    const records = rows.map((r) => ({
      id: String(r.id),
      idempotencyKey: String(r.idempotency_key),
      accountId: String(r.account_id),
      workspaceId: String(r.workspace_id),
      organisationId: r.organisation_id ? String(r.organisation_id) : undefined,
      scopeType: r.scope_type ? String(r.scope_type) : undefined,
      scopeId: r.scope_id ? String(r.scope_id) : undefined,
      isLegacy: Number(r.is_legacy) === 1,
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

    // Re-register durable file references for all account refs BEFORE abandoned-file cleanup runs
    const allRefRows = await offlineDbAdapter.querySql<{ owner_ref: string; uri: string }>(
      'SELECT owner_ref, uri FROM offline_file_refs WHERE account_id = ?;',
      [accountId]
    );
    for (const ref of allRefRows) {
      attachmentService.markFileReferenced(String(ref.uri), String(ref.owner_ref));
    }

    for (const rec of records) {
      for (const uri of rec.attachmentUris) {
        attachmentService.markFileReferenced(uri, `outbox:${rec.id}`);
      }
    }
    const drafts = await this.listDraftsByOrganisation(accountId, organisationId);
    for (const d of drafts) {
      for (const uri of d.attachmentUris) {
        attachmentService.markFileReferenced(uri, `draft:${d.id}`);
      }
    }

    await this.retryPendingFileDeletions();
    return records;
  }

  public async getAllDurableProtectedUris(): Promise<string[]> {
    if (!offlineDbAdapter.isNativeAvailable()) {
      throw new Error('Durable SQLite storage is unavailable; cannot verify protected attachment references.');
    }
    await this.initialize();
    const rows = await offlineDbAdapter.querySql<{ uri: string }>(
      'SELECT DISTINCT uri FROM offline_file_refs;'
    );
    return rows.map((r) => String(r.uri)).filter(Boolean);
  }

  public async retryPendingFileDeletions(): Promise<void> {
    if (!offlineDbAdapter.isNativeAvailable()) return;
    await this.initialize();
    const pending = await offlineDbAdapter.querySql<{ uri: string }>(
      'SELECT uri FROM pending_file_deletions;'
    );
    for (const row of pending) {
      const uri = String(row.uri);
      try {
        const deleted = await attachmentService.safeDeleteFile(uri);
        if (deleted) {
          await offlineDbAdapter.executeSql('DELETE FROM pending_file_deletions WHERE uri = ?;', [uri]);
        }
      } catch {
        // Keep durable pending_file_deletions row for future retry
      }
    }
  }

  public async clearAccountData(accountId: string): Promise<void> {
    if (!accountId) return;
    await this.initialize();

    const refs = await offlineDbAdapter.querySql<{ owner_ref: string; uri: string }>(
      'SELECT owner_ref, uri FROM offline_file_refs WHERE account_id = ?;',
      [accountId]
    );
    const draftRows = await offlineDbAdapter.querySql<{ attachment_uris_json: string }>(
      'SELECT attachment_uris_json FROM local_drafts WHERE account_id = ?;',
      [accountId]
    );
    const outboxRows = await offlineDbAdapter.querySql<{ attachment_uris_json: string }>(
      'SELECT attachment_uris_json FROM outbox_operations WHERE account_id = ?;',
      [accountId]
    );

    const urisToDelete = new Set<string>();
    for (const ref of refs) urisToDelete.add(String(ref.uri));
    for (const row of draftRows) {
      const uris = JSON.parse(String(row.attachment_uris_json)) as string[];
      uris.forEach((u) => urisToDelete.add(u));
    }
    for (const row of outboxRows) {
      const uris = JSON.parse(String(row.attachment_uris_json)) as string[];
      uris.forEach((u) => urisToDelete.add(u));
    }

    const nowUtc = new Date().toISOString();
    const statements: SqlStatement[] = [
      { sql: 'DELETE FROM local_drafts WHERE account_id = ?;', params: [accountId] },
      { sql: 'DELETE FROM outbox_operations WHERE account_id = ?;', params: [accountId] },
      { sql: 'DELETE FROM offline_file_refs WHERE account_id = ?;', params: [accountId] },
      ...Array.from(urisToDelete).map((uri) => ({
        sql: 'INSERT OR REPLACE INTO pending_file_deletions (uri, account_id, created_at_utc) VALUES (?, ?, ?);',
        params: [uri, accountId, nowUtc],
      })),
    ];

    // Atomic SQLite deletion + durable cleanup registration
    await offlineDbAdapter.executeTransaction(statements);

    // Only after SQLite commit, unmark in-memory refs and attempt physical file deletion
    for (const ref of refs) {
      attachmentService.unmarkFileReferenced(String(ref.uri), String(ref.owner_ref));
    }
    await this.retryPendingFileDeletions();
  }

  public getMaxRetryAttempts(): number {
    return this.maxRetryAttempts;
  }
}

export const offlineService = new OfflineService();
