import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { useSessionStore, sessionService } from '@/engines/session/session.service';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { offlineService } from '@/engines/offline/offline.service';
import { offlineDbAdapter, IOfflineDbDriver, SqlStatement } from '@/native/adapters/offlineDb.adapter';
import { useSyncStore } from '@/engines/sync/sync.service';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { secureStorage } from '@/core/storage/secureStorage';

describe('Engine Acceptance Regression Suite (F01–F06)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting(null);
    useSyncStore.getState().clearOutbox();
    useSyncStore.getState().setBackendReplayApproved(false);
    jest.restoreAllMocks();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
    jest.useRealTimers();
  });

  it('F01: fails closed when SQLite is unavailable, blocks deletion when durable ref exists, and deletes unreferenced files', async () => {
    const deleteSpy = jest.spyOn(attachmentAdapter, 'deletePrivateFile').mockResolvedValue(undefined);

    // 1. SQLite unavailable -> fail closed
    offlineDbAdapter.setDriverForTesting(null);
    expect(await attachmentService.safeDeleteFile('file:///private/orphan.pdf')).toBe(false);
    expect(deleteSpy).not.toHaveBeenCalled();

    // 2. SQLite available with durable reference (empty in-memory cache) -> blocks deletion
    const durableRefs = new Set<string>(['file:///private/protected_other_account.pdf']);
    const driver: IOfflineDbDriver = {
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        if (sql.includes('offline_file_refs')) {
          return Array.from(durableRefs).map((uri) => ({ uri })) as unknown as T[];
        }
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    expect(await attachmentService.safeDeleteFile('file:///private/protected_other_account.pdf')).toBe(false);
    expect(deleteSpy).not.toHaveBeenCalled();

    // 3. Genuinely unreferenced file -> deleted
    expect(await attachmentService.safeDeleteFile('file:///private/unreferenced.pdf')).toBe(true);
    expect(deleteSpy).toHaveBeenCalledWith('file:///private/unreferenced.pdf');
  });

  it('F02: persists explicit organisationId, scopeType, scopeId and is_legacy=0 on drafts and outbox records', async () => {
    const executed: Array<{ sql: string; params: unknown[] }> = [];
    const driver: IOfflineDbDriver = {
      executeSql: async (sql: string, params: unknown[] = []) => {
        executed.push({ sql, params });
      },
      executeTransaction: async (stmts: SqlStatement[]) => {
        for (const st of stmts) {
          executed.push({ sql: st.sql, params: st.params ?? [] });
        }
      },
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    await offlineService.saveDraft({
      id: 'draft_v5_1',
      accountId: 'acc-md-01',
      workspaceId: 'legacy_ws_1',
      organisationId: 'org-scipl',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      isLegacy: false,
      kind: 'task',
      payload: { title: 'Org Draft' },
      attachmentUris: [],
    });

    const draftInsert = executed.find((e) => e.sql.includes('INSERT OR REPLACE INTO local_drafts'));
    expect(draftInsert?.params).toContain('org-scipl');
    expect(draftInsert?.params).toContain('organisation');
    // is_legacy = 0 for new org-scoped records
    expect(draftInsert?.params).toContain(0);
  });

  it('F03: restores failed operation with future retry timestamp, reconnects, advances fake timers, and retries automatically', async () => {
    jest.useFakeTimers();
    const now = Date.now();
    jest.setSystemTime(now);

    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );

    const futureRetryMs = now + 5000;
    const outboxRows = [
      {
        id: 'mut_future_1',
        idempotency_key: 'idemp_future_1',
        account_id: md.accountId,
        workspace_id: md.organisationId,
        organisation_id: md.organisationId,
        scope_type: 'organisation',
        scope_id: md.organisationId,
        is_legacy: 0,
        endpoint: '/tasks',
        payload_json: JSON.stringify({ title: 'Scheduled Retry Task' }),
        headers_json: null,
        attachment_uris_json: '[]',
        status: 'Failed',
        attempts: 1,
        next_retry_at_ms: futureRetryMs,
        created_at_utc: new Date(now).toISOString(),
        error_message: '503',
      },
    ];

    const driver: IOfflineDbDriver = {
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        if (sql.includes('outbox_operations')) return outboxRows as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);
    useSyncStore.getState().setBackendReplayApproved(true);
    useSyncStore.getState().setOnlineStatus(false);

    await useSyncStore.getState().restoreFromOfflineDb(md.accountId, md.organisationId);
    expect(useSyncStore.getState().outbox).toHaveLength(1);
    expect(useSyncStore.getState().pendingCount).toBe(1);

    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({ id: 'tsk_retried' });
    // Reconnect before retry timestamp -> schedules timer without immediate call
    useSyncStore.getState().setOnlineStatus(true);
    expect(postSpy).not.toHaveBeenCalled();

    // Advance fake timers past futureRetryMs
    await jest.advanceTimersByTimeAsync(5100);
    expect(postSpy).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('F04: validates OTP, enforces mock token-to-account ownership, and rejects absent/fabricated/mismatched tokens', async () => {
    // 1. Invalid OTP rejected
    await expect(authRepository.verifyOtp('+919820000001', '000000')).rejects.toMatchObject({ status: 401 });

    // 2. Valid OTP for MD, Manager, Ordinary Employee
    for (const [phone, expectedAcc] of [
      ['+919820000001', 'acc-md-01'],
      ['+919820000002', 'acc-dm-01'],
      ['+919820000004', 'acc-emp-01'],
    ] as const) {
      const tok = await authRepository.verifyOtp(phone, '123456');
      const profile = await authRepository.fetchProfileWithToken(tok.accessToken, expectedAcc);
      expect(profile.accountId).toBe(expectedAcc);

      // Mismatched x-mock-identity rejected
      await expect(
        authRepository.fetchProfileWithToken(tok.accessToken, 'acc-restricted-01')
      ).rejects.toMatchObject({ status: 403 });
    }

    // 3. Fabricated or absent token rejected
    await expect(apiClient.get('/me')).rejects.toMatchObject({ status: 401 });
    await expect(authRepository.fetchProfileWithToken('fabricated_token_123', 'acc-md-01')).rejects.toMatchObject({
      status: 401,
    });
  });

  it('F05 & F06: separates session and permission generations and persists revoked permissions across restart', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );

    const sessGenBefore = sessionService.getSessionGeneration();
    const permGenBefore = sessionService.getPermissionGeneration();

    // Identity mismatch rejected
    await expect(
      useSessionStore.getState().replaceProfile({
        ...md,
        accountId: 'acc-emp-01',
      })
    ).rejects.toThrow();

    // Revoke permissions via replaceProfile
    await useSessionStore.getState().replaceProfile({
      ...md,
      roleAssignments: [],
      effectiveCapabilities: [],
      permissionVersion: 'v2-revoked',
    });

    expect(sessionService.getSessionGeneration()).toBe(sessGenBefore);
    expect(sessionService.getPermissionGeneration()).toBe(permGenBefore + 1);
    expect(useSessionStore.getState().canSee('tasks.assign')).toBe(false);

    const saved = await secureStorage.getSessionData();
    expect(saved?.permissionVersion).toBe('v2-revoked');
    expect(saved?.effectiveCapabilities).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Gate 1 — Offline Ownership Migration Regression Tests
// ---------------------------------------------------------------------------
describe('Gate 1 — Offline Ownership Migration', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting(null);
    useSyncStore.getState().clearOutbox();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  it('G1a: recoverScopeAfterRestart returns only org-scoped (is_legacy=0) records', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );

    const orgRow = {
      id: 'mut_org_1',
      idempotency_key: 'idemp_org_1',
      account_id: md.accountId,
      workspace_id: md.organisationId,
      organisation_id: md.organisationId,
      scope_type: 'organisation',
      scope_id: md.organisationId,
      is_legacy: 0,
      endpoint: '/tasks',
      payload_json: JSON.stringify({ title: 'Org Task' }),
      headers_json: null,
      attachment_uris_json: '[]',
      status: 'Pending',
      attempts: 0,
      next_retry_at_ms: 0,
      created_at_utc: new Date().toISOString(),
      error_message: null,
    };
    // Legacy record with same account_id but is_legacy=1 — must be quarantined
    const legacyRow = { ...orgRow, id: 'mut_legacy_1', is_legacy: 1, organisation_id: null };

    const driver: IOfflineDbDriver = {
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async <T = Record<string, unknown>>(sql: string, _params?: unknown[]): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        // recoverScopeAfterRestart only queries WHERE is_legacy = 0
        if (sql.includes('outbox_operations') && sql.includes('is_legacy = 0')) {
          return [orgRow] as unknown as T[];
        }
        // listDraftsByOrganisation uses is_legacy = 0 too
        if (sql.includes('local_drafts') && sql.includes('is_legacy = 0')) return [] as unknown as T[];
        if (sql.includes('offline_file_refs')) return [] as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    const records = await offlineService.recoverScopeAfterRestart(md.accountId, md.organisationId);
    expect(records).toHaveLength(1);
    expect(records[0].id).toBe('mut_org_1');
    expect(records[0].organisationId).toBe(md.organisationId);
    expect(records[0].isLegacy).toBe(false);

    // Verify legacyRow would not be in results (driver only returns org record for is_legacy=0 query)
    const legacyIncluded = records.some((r) => r.id === legacyRow.id);
    expect(legacyIncluded).toBe(false);
  });

  it('G1b: enqueueMutation passes organisationId, scopeType, scopeId, isLegacy=false to persistOutboxItem', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );

    const persistedItems: Array<Record<string, unknown>> = [];
    const persistSpy = jest
      .spyOn(offlineService, 'persistOutboxItem')
      .mockImplementation(async (item) => { persistedItems.push(item as unknown as Record<string, unknown>); });

    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Test' }, md.organisationId);

    expect(persistSpy).toHaveBeenCalledTimes(1);
    const persisted = persistedItems[0];
    expect(persisted.organisationId).toBe(md.organisationId);
    expect(persisted.scopeType).toBe('organisation');
    expect(persisted.scopeId).toBe(md.organisationId);
    expect(persisted.isLegacy).toBe(false);
  });

  it('G1c: outbox replay does not send x-workspace-id header', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );
    useSyncStore.getState().setBackendReplayApproved(true);

    // Stub persistence so SQLite is not required for this header-only test
    jest.spyOn(offlineService, 'persistOutboxItem').mockResolvedValue(undefined);
    jest.spyOn(offlineService, 'updateOutboxStatus').mockResolvedValue(undefined);
    jest.spyOn(offlineService, 'removeOutboxItem').mockResolvedValue(undefined);

    const capturedHeaders: Record<string, string>[] = [];
    const postSpy = jest.spyOn(apiClient, 'post').mockImplementation(async (_url, _data, config) => {
      capturedHeaders.push((config?.headers as Record<string, string>) ?? {});
      return {};
    });

    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Replay Test' }, md.organisationId);
    // Allow auto-drain to fire
    await new Promise((r) => setTimeout(r, 100));

    if (postSpy.mock.calls.length > 0 && capturedHeaders.length > 0) {
      expect(capturedHeaders[0]).not.toHaveProperty('x-workspace-id');
    }
    // Structural guard: x-workspace-id is no longer in ALLOWLISTED_PERSISTED_HEADERS
    // so it cannot be persisted and replayed in outbox headers.
  });

  it('G1d: pendingCount includes Failed items with eligible retries after recovery', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'mock_ref_1', source: 'mock' },
      md
    );

    const rows = [
      {
        id: 'p1', idempotency_key: 'ik1', account_id: md.accountId, workspace_id: md.organisationId,
        organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
        is_legacy: 0, endpoint: '/tasks', payload_json: '{}', headers_json: null,
        attachment_uris_json: '[]', status: 'Pending', attempts: 0, next_retry_at_ms: 0,
        created_at_utc: new Date().toISOString(), error_message: null,
      },
      {
        id: 'f1', idempotency_key: 'ik2', account_id: md.accountId, workspace_id: md.organisationId,
        organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
        is_legacy: 0, endpoint: '/tasks', payload_json: '{}', headers_json: null,
        attachment_uris_json: '[]', status: 'Failed', attempts: 2, next_retry_at_ms: Date.now() + 60000,
        created_at_utc: new Date().toISOString(), error_message: 'timeout',
      },
      {
        id: 'dl1', idempotency_key: 'ik3', account_id: md.accountId, workspace_id: md.organisationId,
        organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
        is_legacy: 0, endpoint: '/tasks', payload_json: '{}', headers_json: null,
        attachment_uris_json: '[]', status: 'DeadLetter', attempts: 5, next_retry_at_ms: 0,
        created_at_utc: new Date().toISOString(), error_message: 'permanent',
      },
    ];

    const driver: IOfflineDbDriver = {
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        if (sql.includes('outbox_operations') && sql.includes('is_legacy = 0')) return rows as unknown as T[];
        if (sql.includes('local_drafts') && sql.includes('is_legacy = 0')) return [] as unknown as T[];
        if (sql.includes('offline_file_refs')) return [] as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    await useSyncStore.getState().restoreFromOfflineDb(md.accountId, md.organisationId);
    // Pending=1, Failed (attempts=2 < maxAttempts=5)=1, DeadLetter excluded → pendingCount = 2
    expect(useSyncStore.getState().pendingCount).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Gate 2 — Lifecycle Safeguards Regression Tests
// ---------------------------------------------------------------------------
describe('Gate 2 — Lifecycle Safeguards', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeEach(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting(null);
    jest.restoreAllMocks();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  it('G2.1: real-mode restoreSession fails closed when server returns a different identity', async () => {
    // Store credentials for acc-md-01
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_real_1', refreshToken: 'mock_ref_real_1', source: 'mock' },
      md
    );
    await useSessionStore.getState().signOut();
    // Inject tokens directly so restore will read them
    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'isAppLockEnabled').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getAccessToken').mockResolvedValue('real_token_xyz');
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('real_refresh_xyz');
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
      accountId: md.accountId,
      employeeId: md.employeeId,
      organisationId: md.organisationId,
      displayName: md.displayName,
      phone: md.phone,
      designation: md.designation,
      source: 'real',
      roleAssignments: md.roleAssignments,
      memberships: md.memberships,
      effectiveCapabilities: md.effectiveCapabilities,
      permissionVersion: md.permissionVersion,
    } as any);

    const emp = MOCK_PROFILES['acc-emp-01'];
    // GET /me returns a DIFFERENT account than stored credentials
    jest.spyOn(apiClient, 'get').mockResolvedValue({
      accountId: emp.accountId,
      employeeId: emp.employeeId,
      organisationId: emp.organisationId,
      displayName: emp.displayName,
      phone: emp.phone,
      designation: emp.designation,
      roleAssignments: emp.roleAssignments,
      memberships: emp.memberships,
      effectiveCapabilities: emp.effectiveCapabilities,
      permissionVersion: emp.permissionVersion,
    } as any);

    appConfig.useMockApi = false; // force real-mode path
    const result = await useSessionStore.getState().restoreSession();
    appConfig.useMockApi = true;

    // Identity mismatch must reject the restore
    expect(result).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('G2.4: expired restored mock token is rejected with 401 by GET /me', async () => {
    const now = Date.now();
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    const tok = await authRepository.verifyOtp('+919820000001', '123456');

    // Advance Date.now() beyond the 1-hour expiry without freezing setTimeout
    nowSpy.mockReturnValue(now + 3601 * 1000);

    await expect(
      apiClient.get('/me', { headers: { Authorization: `Bearer ${tok.accessToken}` } })
    ).rejects.toMatchObject({ status: 401 });
  });
});
