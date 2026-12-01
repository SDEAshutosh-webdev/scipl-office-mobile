import { activateTestSession } from '../helpers/sessionTestHelper';
import { appConfig } from '@/core/config';
import { offlineDbAdapter, IOfflineDbDriver, SqlParam, SqlRow, SqlStatement } from '@/native/adapters/offlineDb.adapter';
import { offlineService, computeBackoffDelayMs } from '@/engines/offline/offline.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { useSessionStore } from '@/engines/session/session.service';

class InMemoryOfflineDbDriver implements IOfflineDbDriver {
  public migrations: Array<{ version: number; name: string; applied_at_utc: string }> = [];
  public drafts = new Map<string, SqlRow>();
  public outbox = new Map<string, SqlRow>();
  public fileRefs = new Map<string, SqlRow>();

  async executeSql(sql: string, params: SqlParam[] = []): Promise<void> {
    const s = sql.trim();
    if (s.startsWith('CREATE TABLE') || s.startsWith('CREATE INDEX')) {
      return;
    }
    if (s.startsWith('INSERT INTO schema_migrations')) {
      this.migrations.push({
        version: Number(params[0]),
        name: String(params[1]),
        applied_at_utc: String(params[2]),
      });
      return;
    }
    if (s.startsWith('INSERT OR REPLACE INTO local_drafts')) {
      this.drafts.set(String(params[0]), {
        id: params[0],
        account_id: params[1],
        workspace_id: params[2],
        kind: params[3],
        payload_json: params[4],
        attachment_uris_json: params[5],
        updated_at_utc: params[6],
        organisation_id: params[7],
        scope_type: params[8],
        scope_id: params[9],
        is_legacy: params[10],
      });
      return;
    }
    if (s.startsWith('DELETE FROM local_drafts WHERE id =')) {
      const id = String(params[0]);
      const row = this.drafts.get(id);
      if (row && row.account_id === params[1] && row.workspace_id === params[2]) {
        this.drafts.delete(id);
      }
      return;
    }
    if (s.startsWith('DELETE FROM local_drafts WHERE account_id =')) {
      for (const [k, v] of this.drafts.entries()) {
        if (v.account_id === params[0]) this.drafts.delete(k);
      }
      return;
    }
    if (s.startsWith('INSERT OR REPLACE INTO offline_file_refs')) {
      this.fileRefs.set(`${params[0]}::${params[1]}`, {
        owner_ref: params[0],
        uri: params[1],
        account_id: params[2],
        workspace_id: params[3],
        created_at_utc: params[4],
      });
      return;
    }
    if (s.startsWith('DELETE FROM offline_file_refs WHERE owner_ref = ? AND account_id =')) {
      for (const [k, v] of this.fileRefs.entries()) {
        if (v.owner_ref === params[0] && v.account_id === params[1] && v.workspace_id === params[2]) {
          this.fileRefs.delete(k);
        }
      }
      return;
    }
    if (s.startsWith('DELETE FROM offline_file_refs WHERE owner_ref =')) {
      for (const [k, v] of this.fileRefs.entries()) {
        if (v.owner_ref === params[0]) this.fileRefs.delete(k);
      }
      return;
    }
    if (s.startsWith('DELETE FROM offline_file_refs WHERE account_id =')) {
      for (const [k, v] of this.fileRefs.entries()) {
        if (v.account_id === params[0]) this.fileRefs.delete(k);
      }
      return;
    }
    if (s.startsWith('INSERT OR REPLACE INTO outbox_operations')) {
      this.outbox.set(String(params[0]), {
        id: params[0],
        idempotency_key: params[1],
        account_id: params[2],
        workspace_id: params[3],
        endpoint: params[4],
        payload_json: params[5],
        headers_json: params[6],
        attachment_uris_json: params[7],
        status: params[8],
        attempts: params[9],
        next_retry_at_ms: params[10],
        created_at_utc: params[11],
        error_message: params[12],
      });
      return;
    }
    if (s.startsWith('UPDATE outbox_operations SET status = \'Pending\'')) {
      for (const v of this.outbox.values()) {
        if (v.account_id === params[0] && v.workspace_id === params[1] && v.status === 'Syncing') {
          v.status = 'Pending';
        }
      }
      return;
    }
    if (s.startsWith('UPDATE outbox_operations')) {
      const row = this.outbox.get(String(params[4]));
      if (row) {
        row.status = params[0];
        row.attempts = params[1];
        row.next_retry_at_ms = params[2];
        row.error_message = params[3];
      }
      return;
    }
    if (s.startsWith('DELETE FROM outbox_operations WHERE id =')) {
      this.outbox.delete(String(params[0]));
      return;
    }
    if (s.startsWith('DELETE FROM outbox_operations WHERE account_id =')) {
      for (const [k, v] of this.outbox.entries()) {
        if (v.account_id === params[0]) this.outbox.delete(k);
      }
    }
  }

  async querySql<T extends SqlRow = SqlRow>(sql: string, params: SqlParam[] = []): Promise<T[]> {
    const s = sql.trim();
    if (s.includes('FROM schema_migrations')) {
      return this.migrations.map((m) => ({ version: m.version }) as unknown as T);
    }
    if (s.includes('FROM local_drafts') && s.includes('WHERE account_id =')) {
      return Array.from(this.drafts.values()).filter(
        (d) =>
          d.account_id === params[0] &&
          d.workspace_id === params[1] &&
          d.organisation_id != null &&
          Number(d.is_legacy) === 0
      ) as T[];
    }
    if (s.includes('FROM local_drafts WHERE id =')) {
      const d = this.drafts.get(String(params[0]));
      return d && d.account_id === params[1] && d.workspace_id === params[2] ? ([d] as T[]) : [];
    }
    if (s.includes('FROM outbox_operations')) {
      return Array.from(this.outbox.values()).filter(
        (o) => o.account_id === params[0] && o.workspace_id === params[1]
      ) as T[];
    }
    if (s.includes('FROM offline_file_refs WHERE account_id =')) {
      return Array.from(this.fileRefs.values()).filter(
        (r) => r.account_id === params[0]
      ) as T[];
    }
    return [];
  }

  async executeTransaction(statements: SqlStatement[]): Promise<void> {
    for (const stmt of statements) {
      await this.executeSql(stmt.sql, stmt.params ?? []);
    }
  }
}

describe('Phase 4 Checkpoint 3: Offline SQLite Engine', () => {
  let driver: InMemoryOfflineDbDriver;
  const origUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    driver = new InMemoryOfflineDbDriver();
    offlineDbAdapter.setDriverForTesting(driver);
    offlineService.resetInitializationForTesting();
    useSyncStore.getState().clearOutbox();
    useSyncStore.getState().setBackendReplayApproved(false);
    attachmentService.clear();
    appConfig.useMockApi = true;

    await activateTestSession();
  });

  afterEach(() => {
    offlineDbAdapter.setDriverForTesting(null);
    appConfig.useMockApi = origUseMock;
  });

  it('runs versioned migrations idempotently and rejects storing auth tokens in SQLite', async () => {
    const versions = await offlineService.getAppliedMigrationVersions();
    expect(versions).toEqual([1, 2, 3, 4, 5]);
    // Re-initialize does not duplicate migrations
    offlineService.resetInitializationForTesting();
    expect(await offlineService.getAppliedMigrationVersions()).toEqual([1, 2, 3, 4, 5]);

    await expect(
      offlineService.saveDraft({
        id: 'bad_draft',
        accountId: 'emp_off_1',
        workspaceId: '1',
        organisationId: 'org-scipl',
        kind: 'task',
        payload: { accessToken: 'secret_jwt' },
        attachmentUris: [],
      })
    ).rejects.toThrow('Security violation');
  });

  it('persists drafts and outbox, protects referenced files, recovers Syncing->Pending on restart, and cleans up on logout', async () => {
    jest.spyOn(attachmentAdapter, 'privateFileExists').mockResolvedValue(true);
    const fileUri = 'file:///data/user/0/com.sciploffice/files/attachments/draft_photo.jpg';
    await offlineService.saveDraft({
      id: 'draft_1',
      accountId: useSessionStore.getState().accountId,
      workspaceId: useSessionStore.getState().organisationId,
      organisationId: useSessionStore.getState().organisationId,
      kind: 'task',
      payload: { title: 'Site Draft' },
      attachmentUris: [fileUri],
    });
    expect(attachmentService.isFileReferenced(fileUri)).toBe(true);
    expect(
      await offlineService.listDrafts(
        useSessionStore.getState().accountId,
        useSessionStore.getState().organisationId
      )
    ).toHaveLength(1);
    expect(await offlineService.listDrafts(useSessionStore.getState().accountId, '2')).toHaveLength(0);

    // Simulate an interrupted Syncing row left in SQLite across process restart
    await offlineService.persistOutboxItem({
      id: 'mut_crash_1',
      idempotencyKey: 'idemp_crash_1',
      accountId: useSessionStore.getState().accountId,
      workspaceId: useSessionStore.getState().organisationId,
      endpoint: '/tasks',
      payload: { title: 'Crashed Mid-Sync' },
      attachmentUris: [fileUri],
      status: 'Syncing',
      attempts: 1,
      nextRetryAtMs: 0,
      createdAtUtc: new Date().toISOString(),
    });

    attachmentService.clear();
    await useSyncStore.getState().restoreFromOfflineDb(
      useSessionStore.getState().accountId,
      useSessionStore.getState().organisationId
    );
    const restored = useSyncStore.getState().outbox;
    expect(restored).toHaveLength(1);
    expect(restored[0].status).toBe('Pending');
    expect(attachmentService.isFileReferenced(fileUri)).toBe(true);

    // Logout clears account SQLite data and releases file references
    await useSessionStore.getState().signOut();
    expect(driver.drafts.size).toBe(0);
    expect(driver.outbox.size).toBe(0);
    expect(attachmentService.isFileReferenced(fileUri)).toBe(false);
  });

  it('refuses automatic replay when backend is unapproved in real mode and applies exponential backoff', async () => {
    appConfig.useMockApi = false;
    useSyncStore.setState({ isOnline: false });
    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Real Mode Queued' }, useSessionStore.getState().organisationId);
    useSyncStore.setState({ isOnline: true });

    const blocked = await useSyncStore.getState().drainOutbox();
    expect(blocked).toEqual({ succeeded: 0, failed: 0 });
    expect(useSyncStore.getState().outbox).toHaveLength(1);
    expect(computeBackoffDelayMs(1)).toBe(2000);
    expect(computeBackoffDelayMs(3)).toBe(8000);
  });

  it('fails closed when SQLite is unavailable and rejects credential headers/alternate fields', async () => {
    await expect(
      offlineService.persistOutboxItem({
        id: 'mut_bad_hdr',
        idempotencyKey: 'idemp_bad_hdr',
        accountId: 'emp_off_1',
        workspaceId: '1',
        endpoint: '/tasks',
        payload: { title: 'Clean' },
        headers: { Authorization: 'Bearer secret_tok' },
        attachmentUris: [],
        status: 'Pending',
        attempts: 0,
        nextRetryAtMs: 0,
        createdAtUtc: new Date().toISOString(),
      })
    ).rejects.toThrow('Security violation');

    await expect(
      offlineService.saveDraft({
        id: 'draft_nested_otp',
        accountId: 'emp_off_1',
        workspaceId: '1',
        organisationId: 'org-scipl',
        kind: 'task',
        payload: { nested: { user_otp: '123456' } },
        attachmentUris: [],
      })
    ).rejects.toThrow('Security violation');

    offlineDbAdapter.setDriverForTesting(null);
    offlineService.resetInitializationForTesting();
    await expect(
      offlineService.saveDraft({
        id: 'draft_no_db',
        accountId: 'emp_off_1',
        workspaceId: '1',
        organisationId: 'org-scipl',
        kind: 'task',
        payload: { title: 'Should Fail Closed' },
        attachmentUris: [],
      })
    ).rejects.toThrow('Native SQLite offline database is unavailable');
  });
});
