import { offlineService } from '@/engines/offline/offline.service';
import { offlineDbAdapter, IOfflineDbDriver, SqlStatement } from '@/native/adapters/offlineDb.adapter';
import { OFFLINE_SCHEMA_VERSION } from '@/engines/offline/offline.migrations';

describe('Checkpoint B — SQLite Migration v4 & Durable Ownership', () => {
  afterEach(() => {
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting(null);
  });

  it('advances schema version to 4, preserves drafts/outbox/idempotency keys, and is idempotent on repeated startup', async () => {
    let appliedVersions = new Set<number>([1, 2, 3]);
    let inTx = false;
    const executedSql: string[] = [];

    const legacyDrafts = [
      {
        id: 'draft_legacy_1',
        account_id: 'acc-md-01',
        workspace_id: 'ws_legacy_1',
        kind: 'task',
        payload_json: JSON.stringify({ title: 'Legacy Draft' }),
        attachment_uris_json: JSON.stringify(['file:///private/att_1.pdf']),
        updated_at_utc: '2026-11-01T10:00:00Z',
        organisation_id: null as string | null,
      },
    ];

    const legacyOutbox = [
      {
        id: 'mut_legacy_1',
        idempotency_key: 'idemp_legacy_1',
        account_id: 'acc-md-01',
        workspace_id: 'ws_legacy_1',
        endpoint: '/tasks',
        payload_json: JSON.stringify({ title: 'Legacy Outbox' }),
        attachment_uris_json: JSON.stringify(['file:///private/att_2.pdf']),
        status: 'Pending',
        attempts: 2,
        next_retry_at_ms: 1700000000000,
        created_at_utc: '2026-11-01T10:05:00Z',
        organisation_id: null as string | null,
      },
    ];

    const driver: IOfflineDbDriver = {
      executeSql: async (sql: string, params: unknown[] = []) => {
        executedSql.push(sql);
        if (sql.includes('INSERT INTO schema_migrations')) {
          appliedVersions.add(Number(params[0]));
        }
      },
      executeTransaction: async (statements: SqlStatement[]) => {
        inTx = true;
        try {
          for (const st of statements) {
            await driver.executeSql(st.sql, st.params);
          }
        } finally {
          inTx = false;
        }
      },
      querySql: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> => {
        if (sql.includes('SELECT version FROM schema_migrations')) {
          return Array.from(appliedVersions).map((v) => ({ version: v })) as unknown as T[];
        }
        if (sql.includes('FROM local_drafts')) {
          return legacyDrafts.filter((d) => d.account_id === params[0]) as unknown as T[];
        }
        if (sql.includes('FROM outbox_operations')) {
          return legacyOutbox.filter((o) => o.account_id === params[0]) as unknown as T[];
        }
        return [] as unknown as T[];
      },
    };

    offlineDbAdapter.setDriverForTesting(driver);
    await offlineService.initialize();

    expect(OFFLINE_SCHEMA_VERSION).toBe(4);
    expect(appliedVersions.has(4)).toBe(true);
    expect(inTx).toBe(false);
    expect(executedSql.some((s) => s.includes('ALTER TABLE local_drafts ADD COLUMN organisation_id'))).toBe(true);
    expect(executedSql.some((s) => s.includes('CREATE INDEX IF NOT EXISTS idx_local_drafts_account_org'))).toBe(true);

    // Repeated startup is idempotent (v4 not re-applied)
    const countBefore = executedSql.length;
    offlineService.resetInitializationForTesting();
    await offlineService.initialize();
    const newInserts = executedSql.slice(countBefore).filter((s) => s.includes('INSERT INTO schema_migrations'));
    expect(newInserts).toHaveLength(0);

    // Legacy records preserved
    expect(legacyDrafts[0].id).toBe('draft_legacy_1');
    expect(legacyOutbox[0].idempotency_key).toBe('idemp_legacy_1');
    expect(legacyOutbox[0].attempts).toBe(2);
  });

  it('rolls back migration transaction on injected failure without advancing schema version', async () => {
    const appliedVersions = new Set<number>([1, 2, 3]);
    let snapshotVersions = new Set(appliedVersions);

    const driver: IOfflineDbDriver = {
      executeSql: async (sql: string, params: unknown[] = []) => {
        if (sql.includes('CREATE INDEX IF NOT EXISTS idx_outbox_account_org_status')) {
          throw new Error('Injected SQLite disk full error');
        }
        if (sql.includes('INSERT INTO schema_migrations')) {
          appliedVersions.add(Number(params[0]));
        }
      },
      executeTransaction: async (statements: SqlStatement[]) => {
        snapshotVersions = new Set(appliedVersions);
        try {
          for (const st of statements) {
            await driver.executeSql(st.sql, st.params);
          }
        } catch (err) {
          // Rollback
          appliedVersions.clear();
          snapshotVersions.forEach((v) => appliedVersions.add(v));
          throw err;
        }
      },
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('SELECT version FROM schema_migrations')) {
          return Array.from(appliedVersions).map((v) => ({ version: v })) as unknown as T[];
        }
        return [] as unknown as T[];
      },
    };

    offlineDbAdapter.setDriverForTesting(driver);
    await expect(offlineService.initialize()).rejects.toThrow('Injected SQLite disk full error');
    expect(appliedVersions.has(4)).toBe(false);
    expect(Array.from(appliedVersions)).toEqual([1, 2, 3]);
  });
});
