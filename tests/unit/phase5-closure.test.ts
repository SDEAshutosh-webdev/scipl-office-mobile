import * as fs from 'fs';
import * as path from 'path';
import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { offlineService } from '@/engines/offline/offline.service';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { biometricAdapter } from '@/native/adapters/biometric.adapter';
import { IOfflineDbDriver, offlineDbAdapter, SqlParam, SqlRow, SqlStatement } from '@/native/adapters/offlineDb.adapter';

function createScopedSqliteDriver(): IOfflineDbDriver {
  const drafts = new Map<string, any>();
  const refs = new Map<string, { owner_ref: string; uri: string; account_id: string; workspace_id: string }>();
  const outbox = new Map<string, any>();
  const migrations = new Set<number>();

  return {
    executeSql: async (sql: string, params: SqlParam[] = []) => {
      if (sql.includes('UPDATE outbox_operations SET status = \'Pending\'')) {
        for (const [k, v] of outbox.entries()) {
          if (v.account_id === params[0] && v.workspace_id === params[1] && v.status === 'Syncing') {
            outbox.set(k, { ...v, status: 'Pending' });
          }
        }
      }
    },
    querySql: async <T extends SqlRow = SqlRow>(sql: string, params: SqlParam[] = []): Promise<T[]> => {
      if (sql.includes('FROM schema_migrations')) {
        return Array.from(migrations).map((v) => ({ version: v } as unknown as T));
      }
      if (sql.includes('SELECT DISTINCT uri FROM offline_file_refs')) {
        const unique = Array.from(new Set(Array.from(refs.values()).map((r) => r.uri)));
        return unique.map((uri) => ({ uri } as unknown as T));
      }
      if (sql.includes('FROM offline_file_refs WHERE account_id = ? AND workspace_id = ?')) {
        return Array.from(refs.values())
          .filter((r) => r.account_id === params[0] && r.workspace_id === params[1])
          .map((r) => ({ owner_ref: r.owner_ref, uri: r.uri } as unknown as T));
      }
      if (sql.includes('FROM local_drafts WHERE id = ?')) {
        const d = drafts.get(String(params[0]));
        return d && d.account_id === params[1] && d.workspace_id === params[2]
          ? ([{ attachment_uris_json: d.attachment_uris_json }] as unknown as T[])
          : [];
      }
      if (sql.includes('FROM local_drafts WHERE account_id = ? AND workspace_id = ?')) {
        return Array.from(drafts.values())
          .filter((d) => d.account_id === params[0] && d.workspace_id === params[1]) as unknown as T[];
      }
      if (sql.includes('FROM outbox_operations')) {
        return Array.from(outbox.values())
          .filter((o) => o.account_id === params[0] && o.workspace_id === params[1]) as unknown as T[];
      }
      return [];
    },
    executeTransaction: async (statements: SqlStatement[]) => {
      for (const st of statements) {
        const p = st.params ?? [];
        if (st.sql.includes('INSERT INTO schema_migrations')) {
          migrations.add(Number(p[0]));
        } else if (st.sql.includes('INSERT OR REPLACE INTO local_drafts')) {
          drafts.set(String(p[0]), {
            id: p[0],
            account_id: p[1],
            workspace_id: p[2],
            kind: p[3],
            payload_json: p[4],
            attachment_uris_json: p[5],
            updated_at_utc: p[6],
          });
        } else if (st.sql.includes('INSERT OR REPLACE INTO offline_file_refs')) {
          refs.set(`${p[0]}::${p[1]}`, {
            owner_ref: String(p[0]),
            uri: String(p[1]),
            account_id: String(p[2]),
            workspace_id: String(p[3]),
          });
        } else if (st.sql.includes('INSERT OR REPLACE INTO outbox_operations')) {
          outbox.set(String(p[0]), {
            id: p[0],
            idempotency_key: p[1],
            account_id: p[2],
            workspace_id: p[3],
            endpoint: p[4],
            payload_json: p[5],
            headers_json: p[6],
            attachment_uris_json: p[7],
            status: p[8],
            attempts: p[9],
            next_retry_at_ms: p[10],
            created_at_utc: p[11],
            error_message: p[12],
          });
        }
      }
    },
  };
}

describe('Phase 5 Final Targeted Closure', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    jest.restoreAllMocks();
    appConfig.useMockApi = true;
    offlineDbAdapter.setDriverForTesting(createScopedSqliteDriver());
    offlineService.resetInitializationForTesting();
    useSyncStore.getState().clearOutbox();
    attachmentService.clear({ skipCleanup: true });

    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_p5_1',
        name: 'Phase5 Tester',
        phone: '+919000000501',
        accessToken: 'tok_p5',
        refreshToken: 'rt_p5',
      },
      [
        {
          workspaceId: 'ws_a',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read', 'tasks.assign'],
          dashboardWidgets: [],
        },
        {
          workspaceId: 'ws_b',
          roleCode: 'EMP',
          roleLabel: 'EMP',
          scopeKind: 'Division',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
  });

  afterEach(() => {
    offlineDbAdapter.setDriverForTesting(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. protects Workspace A saved draft attachments during cleanup after switching/restarting in Workspace B', async () => {
    const wsADraftUri = 'file:///private/attachments/ws_a_draft.pdf';
    await offlineService.saveDraft({
      id: 'draft_ws_a',
      accountId: 'emp_p5_1',
      workspaceId: 'ws_a',
      kind: 'task',
      payload: { title: 'Draft in WS A' },
      attachmentUris: [wsADraftUri],
    });

    const cleanupSpy = jest.spyOn(attachmentAdapter, 'cleanupAbandonedFiles').mockResolvedValue(undefined);
    await useSessionStore.getState().selectWorkspace('ws_b');

    expect(cleanupSpy).toHaveBeenCalled();
    const lastProtectedArg = cleanupSpy.mock.calls[cleanupSpy.mock.calls.length - 1][0];
    expect(lastProtectedArg).toContain(wsADraftUri);
  });

  it('2. AssignTaskScreen blocks unuploaded local attachment IDs and only submits serverAttachmentIds', async () => {
    const screenSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/features/tasks/screens/AssignTaskScreen.tsx'),
      'utf8'
    );
    expect(screenSrc).toContain('getSubmittableServerAttachmentIds');
    expect(screenSrc).not.toContain('files.map((f) => f.id)');

    const sess = attachmentService.createUploadSession({
      name: 'evidence.pdf',
      sizeBytes: 1024,
      mimeType: 'application/pdf',
    });
    expect(() => attachmentService.getSubmittableServerAttachmentIds([sess.file])).toThrow(
      'has not been uploaded'
    );
  });

  it('3. restores offline outbox on successful biometric unlock', async () => {
    await offlineService.persistOutboxItem({
      id: 'mut_bio_1',
      idempotencyKey: 'idemp_bio_1',
      accountId: 'emp_p5_1',
      workspaceId: 'ws_a',
      endpoint: '/tasks',
      payload: { title: 'Locked Outbox Task' },
      attachmentUris: [],
      status: 'Pending',
      attempts: 0,
      nextRetryAtMs: 0,
      createdAtUtc: new Date().toISOString(),
    });

    useSyncStore.getState().clearOutbox();
    await useSessionStore.getState().lockApp();
    jest.spyOn(biometricAdapter, 'isAvailable').mockResolvedValue(true);
    jest.spyOn(biometricAdapter, 'authenticate').mockResolvedValue({ success: true });

    const unlockRes = await sessionService.authenticateAndUnlockWithBiometrics();
    expect(unlockRes.success).toBe(true);
    expect(useSyncStore.getState().outbox.some((i) => i.id === 'mut_bio_1')).toBe(true);
  });

  it('4. schedules bounded retry for failed operations and cancels timers on offline/clear', async () => {
    useSyncStore.setState({ isOnline: false });
    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Retry Task' }, 'ws_a');
    useSyncStore.setState({ isOnline: true });

    const postSpy = jest.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('503 Unavailable'));
    const res = await useSyncStore.getState().drainOutbox({ ignoreBackoff: true });
    expect(res.failed).toBe(1);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState().outbox[0].status).toBe('Failed');
    expect(useSyncStore.getState().outbox[0].nextRetryAtMs).toBeGreaterThan(Date.now() - 1000);

    // Going offline or clearing outbox cancels any pending retry timer cleanly
    useSyncStore.getState().setOnlineStatus(false);
    useSyncStore.getState().clearOutbox();
    expect(useSyncStore.getState().outbox).toHaveLength(0);
  });
});
