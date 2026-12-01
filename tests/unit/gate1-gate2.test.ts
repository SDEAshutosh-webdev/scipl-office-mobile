/**
 * Gate 1 & Gate 2 Regression Tests
 * Gate 1: Offline ownership migration (org-scoped recovery, is_legacy flag, pendingCount, replay headers)
 * Gate 2: Session restoration identity check, expired restored token enforcement
 */
import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { useSessionStore } from '@/engines/session/session.service';
import { offlineService } from '@/engines/offline/offline.service';
import { offlineDbAdapter, IOfflineDbDriver } from '@/native/adapters/offlineDb.adapter';
import { useSyncStore } from '@/engines/sync/sync.service';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { secureStorage } from '@/core/storage/secureStorage';

// ---------------------------------------------------------------------------
// Gate 1 — Offline Ownership Migration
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

  it('G1a: recoverScopeAfterRestart returns only org-scoped (is_legacy=0) records; legacy records are quarantined', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_g1a', refreshToken: 'mock_ref_g1a', source: 'mock' },
      md
    );

    const orgRow = {
      id: 'mut_org_1', idempotency_key: 'ik_org_1',
      account_id: md.accountId, workspace_id: md.organisationId,
      organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
      is_legacy: 0, endpoint: '/tasks', payload_json: '{"title":"Org Task"}',
      headers_json: null, attachment_uris_json: '[]', status: 'Pending',
      attempts: 0, next_retry_at_ms: 0, created_at_utc: new Date().toISOString(), error_message: null,
    };

    const driver: IOfflineDbDriver = {
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        // recoverScopeAfterRestart must query WHERE is_legacy = 0
        if (sql.includes('outbox_operations') && sql.includes('is_legacy = 0')) return [orgRow] as unknown as T[];
        // Legacy records must NOT be returned
        if (sql.includes('outbox_operations')) return [] as unknown as T[];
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
  });

  it('G1b: enqueueMutation passes organisationId, scopeType, scopeId, isLegacy=false to persistOutboxItem', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_g1b', refreshToken: 'mock_ref_g1b', source: 'mock' },
      md
    );

    const persistedItems: Array<Record<string, unknown>> = [];
    jest
      .spyOn(offlineService, 'persistOutboxItem')
      .mockImplementation(async (item) => { persistedItems.push(item as unknown as Record<string, unknown>); });

    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Test' }, md.organisationId);

    expect(persistedItems).toHaveLength(1);
    expect(persistedItems[0].organisationId).toBe(md.organisationId);
    expect(persistedItems[0].scopeType).toBe('organisation');
    expect(persistedItems[0].scopeId).toBe(md.organisationId);
    expect(persistedItems[0].isLegacy).toBe(false);
  });

  it('G1c: outbox replay does not include x-workspace-id header', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_g1c', refreshToken: 'mock_ref_g1c', source: 'mock' },
      md
    );
    useSyncStore.getState().setBackendReplayApproved(true);
    jest.spyOn(offlineService, 'persistOutboxItem').mockResolvedValue(undefined);
    jest.spyOn(offlineService, 'removeOutboxItem').mockResolvedValue(undefined);
    jest.spyOn(offlineService, 'updateOutboxStatus').mockResolvedValue(undefined);

    const capturedHeaders: Record<string, string>[] = [];
    jest.spyOn(apiClient, 'post').mockImplementation(async (_url, _data, config) => {
      capturedHeaders.push((config?.headers as Record<string, string>) ?? {});
      return {};
    });

    await useSyncStore.getState().enqueueMutation('/tasks', { title: 'NoWSHeader' }, md.organisationId);
    await new Promise((r) => setTimeout(r, 150));

    // If drain ran, verify no x-workspace-id leaked
    for (const headers of capturedHeaders) {
      expect(Object.keys(headers).map((k) => k.toLowerCase())).not.toContain('x-workspace-id');
    }
  });

  it('G1d: pendingCount after recovery counts Pending + eligible Failed, excludes DeadLetter', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_g1d', refreshToken: 'mock_ref_g1d', source: 'mock' },
      md
    );

    const rows = [
      {
        id: 'p1', idempotency_key: 'ik_p1', account_id: md.accountId, workspace_id: md.organisationId,
        organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
        is_legacy: 0, endpoint: '/tasks', payload_json: '{}', headers_json: null,
        attachment_uris_json: '[]', status: 'Pending', attempts: 0, next_retry_at_ms: 0,
        created_at_utc: new Date().toISOString(), error_message: null,
      },
      {
        id: 'f1', idempotency_key: 'ik_f1', account_id: md.accountId, workspace_id: md.organisationId,
        organisation_id: md.organisationId, scope_type: 'organisation', scope_id: md.organisationId,
        is_legacy: 0, endpoint: '/tasks', payload_json: '{}', headers_json: null,
        attachment_uris_json: '[]', status: 'Failed', attempts: 2, next_retry_at_ms: Date.now() + 60000,
        created_at_utc: new Date().toISOString(), error_message: 'timeout',
      },
      {
        id: 'dl1', idempotency_key: 'ik_dl1', account_id: md.accountId, workspace_id: md.organisationId,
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
    // Pending=1, Failed (attempts=2 < maxAttempts=5)=1 → pendingCount = 2; DeadLetter excluded
    expect(useSyncStore.getState().pendingCount).toBe(2);
  });

  it('G1e: saveDraft requires organisationId for ordinary drafts and only sets is_legacy=1 when isLegacy=true', async () => {
    const executed: Array<{ sql: string; params: unknown[] }> = [];
    const driver: IOfflineDbDriver = {
      executeSql: async (sql: string, params: unknown[] = []) => { executed.push({ sql, params }); },
      executeTransaction: async (stmts) => {
        for (const st of stmts) executed.push({ sql: st.sql, params: st.params ?? [] });
      },
      querySql: async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
        if (sql.includes('schema_migrations')) return [{ version: 5 }] as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    // New org-scoped draft
    await offlineService.saveDraft({
      id: 'draft_new',
      accountId: 'acc-md-01',
      workspaceId: 'ws1',
      organisationId: 'org-scipl',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      isLegacy: false,
      kind: 'task',
      payload: { title: 'New' },
      attachmentUris: [],
    });
    const newInsert = executed.find((e) => e.sql.includes('INSERT OR REPLACE INTO local_drafts') && (e.params as unknown[]).includes('draft_new'));
    expect(newInsert?.params).toContain(0); // is_legacy = 0
    expect(newInsert?.params).toContain('org-scipl');

    executed.length = 0;

    // Ordinary draft without organisationId must fail closed
    await expect(
      offlineService.saveDraft({
        id: 'draft_unmapped',
        accountId: 'acc-md-01',
        workspaceId: 'ws1',
        kind: 'task',
        payload: { title: 'Unmapped' },
        attachmentUris: [],
      })
    ).rejects.toThrow('organisationId is required');

    // Explicit legacy draft (isLegacy: true)
    await offlineService.saveDraft({
      id: 'draft_legacy',
      accountId: 'acc-md-01',
      workspaceId: 'ws1',
      isLegacy: true,
      kind: 'task',
      payload: { title: 'Legacy' },
      attachmentUris: [],
    });
    const legacyInsert = executed.find((e) => e.sql.includes('INSERT OR REPLACE INTO local_drafts') && (e.params as unknown[]).includes('draft_legacy'));
    expect(legacyInsert?.params).toContain(1); // is_legacy = 1
  });
});

// ---------------------------------------------------------------------------
// Gate 2 — Lifecycle Safeguards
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
    jest.useRealTimers();
  });

  it('G2.1: real-mode restoreSession fails closed when server returns a different identity', async () => {
    const md = MOCK_PROFILES['acc-md-01'];
    const emp = MOCK_PROFILES['acc-emp-01'];

    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'isAppLockEnabled').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getAccessToken').mockResolvedValue('real_token_mismatch');
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('real_refresh_mismatch');
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
      accountId: md.accountId,
      employeeId: md.employeeId,
      organisationId: md.organisationId,
      displayName: md.displayName,
      phone: md.phone ?? '',
      designation: md.designation ?? '',
      source: 'real' as const,
      roleAssignments: md.roleAssignments,
      memberships: md.memberships,
      effectiveCapabilities: md.effectiveCapabilities,
      permissionVersion: md.permissionVersion,
    } as any);

    // GET /me returns a DIFFERENT account identity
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

    appConfig.useMockApi = false; // force real-mode code path
    const result = await useSessionStore.getState().restoreSession();
    appConfig.useMockApi = true;

    expect(result).toBe(false);
    expect(useSessionStore.getState().isAuthenticated).toBe(false);
  });

  it('G2.1: real-mode restoreSession succeeds when server returns matching identity', async () => {
    const md = MOCK_PROFILES['acc-md-01'];

    jest.spyOn(secureStorage, 'isMarkedLoggedOut').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'isAppLockEnabled').mockResolvedValue(false);
    jest.spyOn(secureStorage, 'getAccessToken').mockResolvedValue('real_token_match');
    jest.spyOn(secureStorage, 'getRefreshToken').mockResolvedValue('real_refresh_match');
    jest.spyOn(secureStorage, 'getSessionData').mockResolvedValue({
      accountId: md.accountId,
      employeeId: md.employeeId,
      organisationId: md.organisationId,
      displayName: md.displayName,
      phone: md.phone ?? '',
      designation: md.designation ?? '',
      source: 'real' as const,
      roleAssignments: md.roleAssignments,
      memberships: md.memberships,
      effectiveCapabilities: md.effectiveCapabilities,
      permissionVersion: md.permissionVersion,
    } as any);

    // GET /me returns MATCHING identity
    jest.spyOn(apiClient, 'get').mockResolvedValue({
      accountId: md.accountId,
      employeeId: md.employeeId,
      organisationId: md.organisationId,
      displayName: md.displayName,
      phone: md.phone,
      designation: md.designation,
      roleAssignments: md.roleAssignments,
      memberships: md.memberships,
      effectiveCapabilities: md.effectiveCapabilities,
      permissionVersion: md.permissionVersion,
    } as any);

    appConfig.useMockApi = false;
    const result = await useSessionStore.getState().restoreSession();
    appConfig.useMockApi = true;

    expect(result).toBe(true);
    expect(useSessionStore.getState().isAuthenticated).toBe(true);
    expect(useSessionStore.getState().accountId).toBe(md.accountId);
  });

  it('G2.4: expired OTP-issued mock token is rejected with 401 by GET /me', async () => {
    const now = Date.now();
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

    // Issue a token via OTP
    const tok = await authRepository.verifyOtp('+919820000001', '123456');

    // Advance past 1-hour token expiry without freezing setTimeout
    nowSpy.mockReturnValue(now + 3601 * 1000);

    await expect(
      apiClient.get('/me', { headers: { Authorization: `Bearer ${tok.accessToken}` } })
    ).rejects.toMatchObject({ status: 401 });
  });

  it('G2.4: non-expired OTP-issued mock token is accepted by GET /me', async () => {
    const tok = await authRepository.verifyOtp('+919820000001', '123456');

    const profile = await apiClient.get<{ accountId: string }>('/me', {
      headers: { Authorization: `Bearer ${tok.accessToken}` },
    });
    expect(profile.accountId).toBe('acc-md-01');
  });
});
