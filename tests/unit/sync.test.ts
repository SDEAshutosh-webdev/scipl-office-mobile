import { appConfig } from '@/core/config';
import { useSyncStore } from '@/engines/sync/sync.service';

describe('Offline Mutation Outbox Engine (SYNC-01)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  beforeEach(() => {
    useSyncStore.getState().clearOutbox();
    useSyncStore.getState().setOnlineStatus(true);
  });

  it('enqueues mutations into the offline outbox with an idempotency key', async () => {
    // Set to offline first
    useSyncStore.setState({ isOnline: false });

    const item = await useSyncStore.getState().enqueueMutation(
      '/tasks',
      { title: 'Offline Drainage Inspection' },
      '1'
    );

    expect(item.id).toBeDefined();
    expect(item.idempotencyKey).toBeDefined();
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

    // Reconnect to network
    useSyncStore.setState({ isOnline: true });
    const result = await useSyncStore.getState().drainOutbox();

    expect(result.succeeded).toBe(2);
    expect(result.failed).toBe(0);
    expect(useSyncStore.getState().pendingCount).toBe(0);
    expect(useSyncStore.getState().outbox.length).toBe(0);
  });
});
