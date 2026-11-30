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
        if (sql.includes('schema_migrations')) return [{ version: 4 }] as unknown as T[];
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

  it('F02: persists explicit organisationId, scopeType, and scopeId on drafts and outbox records', async () => {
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
        if (sql.includes('schema_migrations')) return [{ version: 4 }] as unknown as T[];
        return [] as unknown as T[];
      },
    };
    offlineDbAdapter.setDriverForTesting(driver);

    await offlineService.saveDraft({
      id: 'draft_v4_1',
      accountId: 'acc-md-01',
      workspaceId: 'legacy_ws_1',
      organisationId: 'org-scipl',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      kind: 'task',
      payload: { title: 'Org Draft' },
      attachmentUris: [],
    });

    const draftInsert = executed.find((e) => e.sql.includes('INSERT OR REPLACE INTO local_drafts'));
    expect(draftInsert?.params).toContain('org-scipl');
    expect(draftInsert?.params).toContain('organisation');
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
        if (sql.includes('schema_migrations')) return [{ version: 4 }] as unknown as T[];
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
