import { SqlStatement } from '@/native/adapters/offlineDb.adapter';

export interface OfflineMigration {
  version: number;
  name: string;
  statements: SqlStatement[];
}

export const OFFLINE_SCHEMA_VERSION = 5;

export const OFFLINE_MIGRATIONS: OfflineMigration[] = [
  {
    version: 1,
    name: 'init_offline_drafts_and_outbox',
    statements: [
      {
        sql: `CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at_utc TEXT NOT NULL
        );`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS local_drafts (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          workspace_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          attachment_uris_json TEXT NOT NULL,
          updated_at_utc TEXT NOT NULL
        );`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_local_drafts_scope
          ON local_drafts (account_id, workspace_id, updated_at_utc);`,
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS outbox_operations (
          id TEXT PRIMARY KEY,
          idempotency_key TEXT NOT NULL UNIQUE,
          account_id TEXT NOT NULL,
          workspace_id TEXT NOT NULL,
          endpoint TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          headers_json TEXT,
          attachment_uris_json TEXT NOT NULL,
          status TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          next_retry_at_ms INTEGER NOT NULL DEFAULT 0,
          created_at_utc TEXT NOT NULL,
          error_message TEXT
        );`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_outbox_scope_status
          ON outbox_operations (account_id, workspace_id, status, next_retry_at_ms);`,
      },
    ],
  },
  {
    version: 2,
    name: 'add_offline_file_refs_table',
    statements: [
      {
        sql: `CREATE TABLE IF NOT EXISTS offline_file_refs (
          owner_ref TEXT NOT NULL,
          uri TEXT NOT NULL,
          account_id TEXT NOT NULL,
          workspace_id TEXT NOT NULL,
          created_at_utc TEXT NOT NULL,
          PRIMARY KEY (owner_ref, uri)
        );`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_offline_file_refs_scope
          ON offline_file_refs (account_id, workspace_id);`,
      },
    ],
  },
  {
    version: 3,
    name: 'add_pending_file_deletions_table',
    statements: [
      {
        sql: `CREATE TABLE IF NOT EXISTS pending_file_deletions (
          uri TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          created_at_utc TEXT NOT NULL
        );`,
      },
    ],
  },
  {
    version: 4,
    name: 'add_unified_organisation_scope_columns',
    statements: [
      {
        sql: `ALTER TABLE local_drafts ADD COLUMN organisation_id TEXT;`,
      },
      {
        sql: `ALTER TABLE local_drafts ADD COLUMN scope_type TEXT;`,
      },
      {
        sql: `ALTER TABLE local_drafts ADD COLUMN scope_id TEXT;`,
      },
      {
        sql: `ALTER TABLE outbox_operations ADD COLUMN organisation_id TEXT;`,
      },
      {
        sql: `ALTER TABLE outbox_operations ADD COLUMN scope_type TEXT;`,
      },
      {
        sql: `ALTER TABLE outbox_operations ADD COLUMN scope_id TEXT;`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_local_drafts_account_org ON local_drafts(account_id, organisation_id);`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_outbox_account_org_status ON outbox_operations(account_id, organisation_id, status);`,
      },
    ],
  },
  {
    version: 5,
    name: 'add_is_legacy_ownership_flag',
    statements: [
      {
        // is_legacy = 0: new org-scoped record; is_legacy = 1: historical workspace-scoped (DEFAULT for existing rows)
        sql: `ALTER TABLE local_drafts ADD COLUMN is_legacy INTEGER NOT NULL DEFAULT 1;`,
      },
      {
        sql: `ALTER TABLE outbox_operations ADD COLUMN is_legacy INTEGER NOT NULL DEFAULT 1;`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_local_drafts_org_legacy
          ON local_drafts (account_id, organisation_id, is_legacy);`,
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_outbox_org_legacy_status
          ON outbox_operations (account_id, organisation_id, is_legacy, status);`,
      },
    ],
  },
];
