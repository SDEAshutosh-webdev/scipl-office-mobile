import { apiClient } from '@/core/api/client';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { appConfig } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { offlineService } from '@/engines/offline/offline.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { IOfflineDbDriver, offlineDbAdapter } from '@/native/adapters/offlineDb.adapter';

function createMemorySqliteDriver(): {
  driver: IOfflineDbDriver;
  drafts: Map<string, Record<string, unknown>>;
  outbox: Map<string, Record<string, unknown>>;
} {
  const drafts = new Map<string, Record<string, unknown>>();
  const outbox = new Map<string, Record<string, unknown>>();

  const driver: IOfflineDbDriver = {
    executeSql: async (sql: string, params: unknown[] = []) => {
      if (sql.includes('UPDATE outbox_operations')) {
        const [status, attempts, nextRetryAtMs, errorMessage, id] = params as [
          string,
          number,
          number,
          string | null,
          string,
        ];
        const row = outbox.get(id);
        if (row) {
          row.status = status;
          row.attempts = attempts;
          row.next_retry_at_ms = nextRetryAtMs;
          row.error_message = errorMessage;
        }
      }
    },
    executeTransaction: async (stmts) => {
      for (const st of stmts) {
        const p = st.params ?? [];
        if (st.sql.includes('INSERT OR REPLACE INTO local_drafts')) {
          drafts.set(String(p[0]), {
            id: p[0],
            account_id: p[1],
            workspace_id: p[2],
            kind: p[3],
            payload_json: p[4],
            attachment_uris_json: p[5],
            updated_at_utc: p[6],
            organisation_id: p[7],
            scope_type: p[8],
            scope_id: p[9],
            is_legacy: p[10],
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
            organisation_id: p[13],
            scope_type: p[14],
            scope_id: p[15],
            is_legacy: p[16],
          });
        }
      }
    },
    querySql: async <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> => {
      if (sql.includes('schema_migrations')) {
        return [{ version: 1 }, { version: 2 }, { version: 3 }, { version: 4 }, { version: 5 }] as unknown as T[];
      }
      if (sql.includes('FROM local_drafts') && sql.includes('is_legacy = 0')) {
        const [accountId, scopeVal] = params as [string, string];
        return Array.from(drafts.values()).filter(
          (r) =>
            r.account_id === accountId &&
            (r.organisation_id === scopeVal || r.workspace_id === scopeVal) &&
            r.organisation_id != null &&
            Number(r.is_legacy) === 0
        ) as unknown as T[];
      }
      return [] as unknown as T[];
    },
  };

  return { driver, drafts, outbox };
}

describe('Phase 6 Checkpoint A — Bounded Engineering Containment', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
    useSyncStore.getState().clearOutbox();
    attachmentService.clear();
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting(null);
    queryClient.clear();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
    offlineDbAdapter.setDriverForTesting(null);
  });

  it('1. Legacy draft methods do not expose unmapped/legacy records and require explicit organisation ownership for ordinary drafts', async () => {
    const { driver, drafts } = createMemorySqliteDriver();
    offlineDbAdapter.setDriverForTesting(driver);

    await expect(
      offlineService.saveDraft({
        id: 'draft_no_org',
        accountId: 'acc-md-01',
        workspaceId: 'org-scipl',
        kind: 'task',
        payload: { title: 'Unmapped' },
        attachmentUris: [],
      })
    ).rejects.toThrow('organisationId is required');

    // Explicit legacy draft is quarantined from runtime queries
    await offlineService.saveDraft({
      id: 'draft_legacy_only',
      accountId: 'acc-md-01',
      workspaceId: 'org-scipl',
      isLegacy: true,
      kind: 'task',
      payload: { title: 'Legacy' },
      attachmentUris: [],
    });
    expect(drafts.get('draft_legacy_only')?.is_legacy).toBe(1);

    // Ordinary org-owned draft
    await offlineService.saveDraft({
      id: 'draft_org_owned',
      accountId: 'acc-md-01',
      workspaceId: 'org-scipl',
      organisationId: 'org-scipl',
      kind: 'task',
      payload: { title: 'Org Owned' },
      attachmentUris: [],
    });

    const legacyList = await offlineService.listDrafts('acc-md-01', 'org-scipl');
    expect(legacyList.map((d) => d.id)).toEqual(['draft_org_owned']);

    const orgList = await offlineService.listDraftsByOrganisation('acc-md-01', 'org-scipl');
    expect(orgList.map((d) => d.id)).toEqual(['draft_org_owned']);
  });

  it('2. Offline mutations quarantine unsupported or unauthorized operations without losing data and keep unapproved production replay disabled', async () => {
    const { driver, outbox } = createMemorySqliteDriver();
    offlineDbAdapter.setDriverForTesting(driver);

    const dm = MOCK_PROFILES['acc-dm-01']; // Has tasks.assign only in div-a, NOT div-b
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-dm-01_1', refreshToken: 'mock_ref_dm', source: 'mock' },
      dm
    );

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ ok: true } as never);
    useSyncStore.getState().setOnlineStatus(false);

    // Unsupported bulk operation
    await useSyncStore.getState().enqueueMutation(
      '/tasks/bulk',
      { tasks: [{ title: 'Bulk 1' }] },
      dm.organisationId
    );
    // Unauthorized scope (div-b)
    await useSyncStore.getState().enqueueMutation(
      '/tasks',
      { title: 'Cross-division task', divisionId: 'div-b' },
      dm.organisationId
    );

    useSyncStore.getState().setOnlineStatus(true);
    await useSyncStore.getState().drainOutbox({ ignoreBackoff: true });

    expect(postSpy).not.toHaveBeenCalled();
    expect(useSyncStore.getState().outbox).toHaveLength(2);
    expect(useSyncStore.getState().outbox.every((i) => i.status === 'Quarantined')).toBe(true);
    expect(useSyncStore.getState().pendingCount).toBe(0);
    expect(outbox.size).toBe(2);

    // Production replay remains disabled without approval
    appConfig.useMockApi = false;
    useSyncStore.getState().setBackendReplayApproved(false);
    await useSyncStore.getState().enqueueMutation(
      '/tasks',
      { title: 'Div A task', divisionId: 'div-a' },
      dm.organisationId
    );
    const prodRes = await useSyncStore.getState().drainOutbox({ ignoreBackoff: true });
    expect(prodRes).toEqual({ succeeded: 0, failed: 0 });
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('3. Scoped role or membership revocation invalidates restricted cached queries even when capability names remain unchanged', async () => {
    const dm = MOCK_PROFILES['acc-dm-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-dm-01_1', refreshToken: 'mock_ref_dm', source: 'mock' },
      {
        ...dm,
        roleAssignments: [
          ...dm.roleAssignments,
          {
            roleId: 'role-dm-div-b',
            roleCode: 'DIVISION_MANAGER',
            roleName: 'Division Manager',
            scopeType: 'division',
            scopeId: 'div-b',
            capabilities: ['tasks.view', 'divisions.view'],
          },
        ],
        memberships: {
          ...dm.memberships,
          divisionIds: ['div-a', 'div-b'],
        },
      }
    );

    queryClient.setQueryData(['division', 'div-b'], { id: 'div-b', secret: true });
    const removeSpy = jest.spyOn(queryClient, 'removeQueries');

    // Revoke div-b role while effectiveCapabilities names remain identical
    await useSessionStore.getState().replaceProfile({
      ...dm,
      effectiveCapabilities: [...dm.effectiveCapabilities],
    });

    expect(removeSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(['division', 'div-b'])).toBeUndefined();
  });

  it('4. Prevents persistence of attachment references to already-deleted files', async () => {
    const { driver } = createMemorySqliteDriver();
    offlineDbAdapter.setDriverForTesting(driver);
    jest.spyOn(attachmentAdapter, 'deletePrivateFile').mockResolvedValue(undefined);

    const deletedUri = 'file:///private/attachments/deleted_doc.pdf';
    const deleted = await attachmentService.safeDeleteFile(deletedUri);
    expect(deleted).toBe(true);
    expect(attachmentService.isFileDeletedOrPendingDeletion(deletedUri)).toBe(true);

    await expect(
      offlineService.saveDraft({
        id: 'draft_deleted_att',
        accountId: 'acc-md-01',
        workspaceId: 'org-scipl',
        organisationId: 'org-scipl',
        kind: 'task',
        payload: { title: 'Draft with deleted file' },
        attachmentUris: [deletedUri],
      })
    ).rejects.toThrow('Cannot persist draft reference to deleted attachment');

    await expect(
      offlineService.persistOutboxItem({
        id: 'mut_deleted_att',
        idempotencyKey: 'idemp_del_1',
        accountId: 'acc-md-01',
        workspaceId: 'org-scipl',
        organisationId: 'org-scipl',
        scopeType: 'organisation',
        scopeId: 'org-scipl',
        isLegacy: false,
        endpoint: '/tasks',
        payload: { title: 'Task with deleted file' },
        attachmentUris: [deletedUri],
        status: 'Pending',
        attempts: 0,
        nextRetryAtMs: 0,
        createdAtUtc: new Date().toISOString(),
      })
    ).rejects.toThrow('Cannot persist outbox reference to deleted attachment');
  });

  it('5. Validates mock token expiry during cold-start restoration even after in-memory registry loss', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    const expiredAtMs = Date.now() - 60_000;
    const expiredToken = `mock_jwt_token_${md.accountId}_${expiredAtMs - 3600_000}_exp_${expiredAtMs}_abcd`;

    await useSessionStore.getState().activateSession(
      { accessToken: expiredToken, refreshToken: 'mock_ref_exp', source: 'mock' },
      md
    );

    // Simulate cold start: clear in-memory Zustand state & apiClient token/registry, keep secureStorage
    useSessionStore.setState({
      isAuthenticated: false,
      user: null,
      profile: null,
      accountId: '',
      employeeId: '',
      organisationId: '',
      roleAssignments: [],
      capabilities: [],
    });
    apiClient.setToken(null);
    apiClient.setActiveUserId(undefined);

    const restored = await useSessionStore.getState().restoreSession();
    expect(restored).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
    expect(await secureStorage.getAccessToken()).toBeNull();
  });
});
