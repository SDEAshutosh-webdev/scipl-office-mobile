import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { useSyncStore } from '@/engines/sync/sync.service';
import { useSessionStore } from '@/engines/session/session.service';
import { offlineService } from '@/engines/offline/offline.service';
import { offlineDbAdapter, IOfflineDbDriver } from '@/native/adapters/offlineDb.adapter';

function createNoopSqliteDriver(): IOfflineDbDriver {
  return {
    executeSql: async () => undefined,
    querySql: async () => [],
    executeTransaction: async () => undefined,
  };
}

describe('Offline Mutation Outbox Engine (SYNC-01)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  beforeEach(async () => {
    jest.restoreAllMocks();
    offlineDbAdapter.setDriverForTesting(createNoopSqliteDriver());
    offlineService.resetInitializationForTesting();
    useSyncStore.getState().clearOutbox();
    useSyncStore.getState().setOnlineStatus(true);
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_sync_1',
        name: 'Sync User',
        phone: '+919000000188',
        accessToken: 'tok_sync_1',
        refreshToken: 'rt_sync_1',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read', 'tasks.assign'],
          dashboardWidgets: [],
        },
        {
          workspaceId: '2',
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
  });

  it('enqueues mutations into the offline outbox with an idempotency key', async () => {
    useSyncStore.setState({ isOnline: false });

    const item = await useSyncStore.getState().enqueueMutation(
      '/tasks',
      { title: 'Offline Drainage Inspection' },
      '1'
    );

    expect(item.id).toBeDefined();
    expect(item.idempotencyKey).toBeDefined();
    expect(item.accountId).toBe('emp_sync_1');
    expect(item.status).toBe('Pending');
    expect(useSyncStore.getState().pendingCount).toBe(1);
    expect(useSyncStore.getState().outbox.length).toBe(1);
  });

  it('drains the outbox sequentially when network connectivity is restored', async () => {
    useSyncStore.setState({ isOnline: false });

    await useSyncStore.getState().enqueueMutation(
      '/tasks',
      {
        title: 'Offline Task 1',
        description: 'First queued offline action',
        priority: 'Normal',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      },
      '1'
    );

    await useSyncStore.getState().enqueueMutation(
      '/tasks',
      {
        title: 'Offline Task 2',
        description: 'Second queued offline action',
        priority: 'High',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_102' },
      },
      '1'
    );

    expect(useSyncStore.getState().pendingCount).toBe(2);

    useSyncStore.setState({ isOnline: true });
    const result = await useSyncStore.getState().drainOutbox();

    expect(result.succeeded).toBe(2);
    expect(result.failed).toBe(0);
    expect(useSyncStore.getState().pendingCount).toBe(0);
    expect(useSyncStore.getState().outbox.length).toBe(0);
  });

  it('prevents cross-account replay in shared workspaces and classifies permanent 400/422 as DeadLetter', async () => {
    useSyncStore.setState({
      isOnline: true,
      outbox: [
        {
          id: 'mut_other_acc',
          idempotencyKey: 'idemp_other',
          accountId: 'emp_other_user',
          workspaceId: '1',
          endpoint: '/tasks',
          payload: { title: 'Foreign Account Task' },
          status: 'Pending',
          attempts: 0,
          nextRetryAtMs: 0,
          createdAtUtc: new Date().toISOString(),
        },
        {
          id: 'mut_perm_err',
          idempotencyKey: 'idemp_perm',
          accountId: 'emp_sync_1',
          workspaceId: '1',
          endpoint: '/tasks',
          payload: { title: 'Invalid Task' },
          status: 'Pending',
          attempts: 0,
          nextRetryAtMs: 0,
          createdAtUtc: new Date().toISOString(),
        },
      ],
      pendingCount: 2,
    });

    const postSpy = jest.spyOn(apiClient, 'post').mockRejectedValueOnce({
      status: 422,
      message: 'Validation failed',
    });

    const res = await useSyncStore.getState().drainOutbox({ ignoreBackoff: true });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(res.failed).toBe(1);
    const permItem = useSyncStore.getState().outbox.find((i) => i.id === 'mut_perm_err');
    expect(permItem?.status).toBe('DeadLetter');
    // Foreign account item was never replayed
    const foreignItem = useSyncStore.getState().outbox.find((i) => i.id === 'mut_other_acc');
    expect(foreignItem?.status).toBe('Pending');
    expect(useSyncStore.getState().isSyncing).toBe(false);
  });

  it('rejects enqueue when unauthenticated, locked, or targeting an inactive workspace', async () => {
    await useSessionStore.getState().lockApp();
    await expect(
      useSyncStore.getState().enqueueMutation('/tasks', { title: 'Locked' }, '1')
    ).rejects.toThrow('Authenticated, unlocked session required');

    useSessionStore.setState({ isLocked: false });
    await expect(
      useSyncStore.getState().enqueueMutation('/tasks', { title: 'Wrong WS' }, '2')
    ).rejects.toThrow('inactive workspace');
  });
});
