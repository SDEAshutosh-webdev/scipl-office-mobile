import * as http from 'http';
import { AddressInfo } from 'net';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { AppError } from '@/core/errors/AppError';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { attendanceRepository } from '@/features/attendance/repositories/attendance.repository';
import { dashboardRepository } from '@/features/dashboard/repositories/dashboard.repository';
import { divisionRepository } from '@/features/divisions/repositories/division.repository';
import { employeeRepository } from '@/features/employees/repositories/employee.repository';
import { notificationRepository } from '@/features/notifications/repositories/notification.repository';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { teamRepository } from '@/features/teams/repositories/team.repository';
import { resolveStableIdempotencyKey, createIdempotencyKey } from '@/core/api/idempotency';

describe('Phase 3 API Contract Validation & Multi-Page Cursor Pagination', () => {
  const originalApiBaseUrl = appConfig.apiBaseUrl;
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  afterEach(async () => {
    appConfig.apiBaseUrl = originalApiBaseUrl;
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  describe('Multi-Page Cursor Pagination (3+ pages, non-overlapping items)', () => {
    it('paginates tasks across 3 consecutive pages with pageSize=2 until nextCursor is null', async () => {
      const seenIds = new Set<string>();
      let cursor: string | undefined = undefined;
      let pageCount = 0;

      do {
        const page: {
          items: { id: string }[];
          nextCursor: string | null;
          asOfUtc: string;
        } = await apiClient.get<{
          items: { id: string }[];
          nextCursor: string | null;
          asOfUtc: string;
        }>('/tasks', { params: { pageSize: 2, cursor } });

        expect(typeof page.asOfUtc).toBe('string');
        expect(Date.parse(page.asOfUtc)).not.toBeNaN();
        expect(page.items.length).toBeGreaterThan(0);
        expect(page.items.length).toBeLessThanOrEqual(2);

        for (const item of page.items) {
          expect(seenIds.has(item.id)).toBe(false);
          seenIds.add(item.id);
        }

        cursor = page.nextCursor ?? undefined;
        pageCount++;
      } while (cursor);

      expect(pageCount).toBeGreaterThanOrEqual(3);
      expect(seenIds.size).toBeGreaterThanOrEqual(6);
    });

    it('paginates employees, teams, and timeline across multiple pages without duplicates', async () => {
      const empP1 = await employeeRepository.getEmployeesPage({ limit: 2 });
      const empP2 = await employeeRepository.getEmployeesPage({ limit: 2, cursor: empP1.nextCursor! });
      expect(empP1.items).toHaveLength(2);
      expect(empP2.items.length).toBeGreaterThan(0);
      expect(empP1.items[0].id).not.toBe(empP2.items[0].id);

      const teamP1 = await teamRepository.getTeamsPage({ limit: 2 });
      const teamP2 = await teamRepository.getTeamsPage({ limit: 2, cursor: teamP1.nextCursor! });
      expect(teamP1.items).toHaveLength(2);
      expect(teamP2.items.length).toBeGreaterThan(0);
      expect(teamP1.items[0].id).not.toBe(teamP2.items[0].id);

      const tlP1 = await taskRepository.getTaskTimelinePage('tsk_101', { limit: 2 });
      const tlP2 = await taskRepository.getTaskTimelinePage('tsk_101', { limit: 2, cursor: tlP1.nextCursor! });
      expect(tlP1.items).toHaveLength(2);
      expect(tlP2.items.length).toBeGreaterThan(0);
      expect(tlP2.nextCursor).toBeNull();
    });

    it('paginates attendance records cleanly', async () => {
      const attP1 = await attendanceRepository.getRecordsPage({ limit: 2 });
      expect(attP1.items).toHaveLength(2);
      expect(typeof attP1.asOfUtc).toBe('string');
      if (attP1.nextCursor) {
        const attP2 = await attendanceRepository.getRecordsPage({ limit: 2, cursor: attP1.nextCursor });
        expect(attP2.items.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Canonical Wire Headers, Methods & ProblemDetails Error Semantics', () => {
    it('sends PATCH /notifications/{id}/read, Idempotency-Key, and If-Match headers to real HTTP server', async () => {
      const recorded: {
        method: string;
        url: string;
        idempotencyKey?: string;
        ifMatch?: string;
      }[] = [];

      const server = http.createServer((req, res) => {
        recorded.push({
          method: req.method || '',
          url: req.url || '',
          idempotencyKey: req.headers['idempotency-key'] as string | undefined,
          ifMatch: req.headers['if-match'] as string | undefined,
        });

        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'PATCH' && req.url === '/notifications/notif_1/read') {
          res.statusCode = 204;
          res.end();
          return;
        }
        if (req.method === 'POST' && req.url === '/tasks/tsk_101/actions') {
          res.statusCode = 409;
          res.end(
            JSON.stringify({
              type: 'https://scipl.internal/errors/concurrency-conflict',
              title: 'Concurrency Conflict',
              status: 409,
              detail: 'Task rowVersion mismatch',
              traceId: 'trace-409-test',
            })
          );
          return;
        }
        if (req.method === 'POST' && req.url === '/tasks') {
          res.statusCode = 201;
          res.end(JSON.stringify({ id: 'tsk_real_1', title: 'Real Task' }));
          return;
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ title: 'Not Found', status: 404 }));
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        // 1. PATCH /notifications/{id}/read
        useNotificationStore.getState().setUnreadCount(3);
        await notificationRepository.markAsRead('notif_1');
        expect(recorded[0].method).toBe('PATCH');
        expect(recorded[0].url).toBe('/notifications/notif_1/read');

        // 2. POST /tasks sends Idempotency-Key
        await taskRepository.createTask({
          title: 'Contract Header Check',
          description: 'Verify Idempotency-Key',
          priority: 'Normal',
          dueAtUtc: new Date().toISOString(),
          recipient: { employeeId: 'emp_101' },
        });
        expect(recorded[1].method).toBe('POST');
        expect(recorded[1].idempotencyKey).toMatch(/^task_create_/);

        // 3. POST /tasks/{id}/actions sends Idempotency-Key + If-Match and parses 409 ProblemDetails
        await expect(
          taskRepository.executeTaskAction('tsk_101', { code: 'start' }, 'v5')
        ).rejects.toMatchObject({
          status: 409,
          message: 'Task rowVersion mismatch',
          traceId: 'trace-409-test',
        });
        expect(recorded[2].idempotencyKey).toMatch(/^task_action_/);
        expect(recorded[2].ifMatch).toBe('v5');
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('rejects 422 ProblemDetails validation errors without fallback', async () => {
      const server = http.createServer((_req, res) => {
        res.setHeader('Content-Type', 'application/problem+json');
        res.statusCode = 422;
        res.end(
          JSON.stringify({
            title: 'Validation Failed',
            status: 422,
            detail: 'dueAtUtc must be in the future',
            traceId: 'trace-422-test',
            errors: { dueAtUtc: ['Must be future UTC timestamp'] },
          })
        );
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        await expect(
          taskRepository.createTask({
            title: 'Invalid date',
            description: 'Test 422',
            priority: 'Normal',
            dueAtUtc: '2020-01-01T00:00:00Z',
            recipient: { employeeId: 'emp_101' },
          })
        ).rejects.toBeInstanceOf(AppError);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });

  describe('Mandatory If-Match, Stable Idempotency-Key & Period/pageSize Alignment', () => {
    it('enforces mandatory If-Match version on task actions (428 missing, 409 mismatch, 200 match)', async () => {
      appConfig.useMockApi = true;

      // 1. Missing rowVersion at repository boundary fails closed with 428
      await expect(
        taskRepository.executeTaskAction('tsk_101', { code: 'start' }, '')
      ).rejects.toMatchObject({ status: 428 });

      // 2. Direct apiClient call without If-Match header fails closed with 428
      await expect(
        apiClient.post('/tasks/tsk_101/actions', { code: 'start' })
      ).rejects.toMatchObject({ status: 428 });

      // 3. Stale rowVersion fails with 409 Concurrency Conflict
      await expect(
        taskRepository.executeTaskAction('tsk_101', { code: 'start' }, 'stale_version')
      ).rejects.toMatchObject({ status: 409 });

      // 4. Current rowVersion succeeds and bumps rowVersion
      const current = await taskRepository.getTaskById('tsk_101');
      const previousRowVersion = current.rowVersion;
      const updated = await taskRepository.executeTaskAction(
        'tsk_101',
        { code: 'progress', progress: 75 },
        previousRowVersion
      );
      expect(updated.progressPercentage).toBe(75);
      expect(updated.rowVersion).not.toBe(previousRowVersion);
    });

    it('reuses stable Idempotency-Key across retries and offline outbox replay', async () => {
      const seenKeys: string[] = [];
      let shouldFail = true;

      const server = http.createServer((req, res) => {
        const key = req.headers['idempotency-key'] as string;
        seenKeys.push(key);
        res.setHeader('Content-Type', 'application/json');
        if (shouldFail) {
          res.statusCode = 503;
          res.end(JSON.stringify({ title: 'Service Unavailable', status: 503 }));
          return;
        }
        res.statusCode = 201;
        res.end(JSON.stringify({ id: 'tsk_retry_1', title: 'Retried Task' }));
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        // 1. Repository / mutation retry with resolveStableIdempotencyKey
        const cache = new WeakMap<object, string>();
        const payload = {
          title: 'Retry Task',
          description: 'Stable key check',
          priority: 'Normal' as const,
          dueAtUtc: new Date().toISOString(),
          recipient: { employeeId: 'emp_101' },
        };

        const keyAttempt1 = resolveStableIdempotencyKey(cache, payload, 'task_create');
        await expect(taskRepository.createTask(payload, keyAttempt1)).rejects.toMatchObject({
          status: 503,
        });

        shouldFail = false;
        const keyAttempt2 = resolveStableIdempotencyKey(cache, payload, 'task_create');
        expect(keyAttempt2).toBe(keyAttempt1);
        await taskRepository.createTask(payload, keyAttempt2);
        expect(seenKeys[0]).toBe(seenKeys[1]);

        // 2. Offline outbox enqueue -> failed drain -> online replay
        const { offlineDbAdapter } = require('@/native/adapters/offlineDb.adapter');
        const { offlineService } = require('@/engines/offline/offline.service');
        const { useSessionStore } = require('@/engines/session/session.service');
        offlineDbAdapter.setDriverForTesting({
          executeSql: async () => undefined,
          querySql: async () => [],
          executeTransaction: async () => undefined,
        });
        offlineService.resetInitializationForTesting();
        await useSessionStore.getState().setUserSession(
          {
            userId: 'emp_p3_1',
            name: 'Phase3 User',
            phone: '+919000000103',
            accessToken: 'tok_p3',
            refreshToken: 'rt_p3',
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
          ]
        );
        useSyncStore.getState().clearOutbox();
        useSyncStore.getState().setBackendReplayApproved(true);
        useSyncStore.getState().setOnlineStatus(false);
        await useSyncStore.getState().enqueueMutation('/tasks/tsk_101/actions', { code: 'start' }, '1', {
          'If-Match': 'RV_1',
        });

        shouldFail = true;
        useSyncStore.getState().setOnlineStatus(true);
        await new Promise((r) => setTimeout(r, 80));

        shouldFail = false;
        const replayResult = await useSyncStore.getState().drainOutbox({ ignoreBackoff: true });
        expect(replayResult.succeeded).toBe(1);
        expect(seenKeys.length).toBeGreaterThanOrEqual(4);
        expect(seenKeys[2]).toBe(seenKeys[3]);
      } finally {
        const { offlineDbAdapter } = require('@/native/adapters/offlineDb.adapter');
        offlineDbAdapter.setDriverForTesting(null);
        useSyncStore.getState().setBackendReplayApproved(false);
        useSyncStore.getState().clearOutbox();
        useSyncStore.getState().setOnlineStatus(true);
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('sends OpenAPI from/to/timeZone (no period) and pageSize (no limit) on wire', async () => {
      const queries: string[] = [];

      const server = http.createServer((req, res) => {
        queries.push(req.url || '');
        res.setHeader('Content-Type', 'application/json');
        res.statusCode = 200;
        res.end(JSON.stringify({ items: [], nextCursor: null, asOfUtc: new Date().toISOString() }));
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        await dashboardRepository.getHomeDashboard('week');
        await divisionRepository.getDivisionOverview('1', 'month');
        await attendanceRepository.getSummary('today');
        await taskRepository.getTasksPage({ limit: 15 });
        await employeeRepository.getEmployeesPage({ limit: 10 });

        for (const q of queries.slice(0, 3)) {
          expect(q).toContain('from=');
          expect(q).toContain('to=');
          expect(q).toContain('timeZone=');
          expect(q).not.toContain('period=');
        }

        for (const q of queries.slice(3)) {
          expect(q).toContain('pageSize=');
          expect(q).not.toContain('limit=');
        }
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('preserves comment Idempotency-Key across retries and uses distinct keys for separate submissions', async () => {
      const commentKeys: string[] = [];
      let failFirst = true;

      const server = http.createServer((req, res) => {
        commentKeys.push(req.headers['idempotency-key'] as string);
        res.setHeader('Content-Type', 'application/json');
        if (failFirst) {
          failFirst = false;
          res.statusCode = 503;
          res.end(JSON.stringify({ title: 'Service Unavailable', status: 503 }));
          return;
        }
        res.statusCode = 201;
        res.end(
          JSON.stringify({
            id: `c_${commentKeys.length}`,
            taskId: 'tsk_101',
            author: { id: 'emp_1', name: 'Ashok Rao', designation: 'MD' },
            content: 'Approved',
            createdAtUtc: new Date().toISOString(),
          })
        );
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        // Logical submission 1: fails once, retries with exact same key
        const submission1Key = createIdempotencyKey('task_comment');
        await expect(
          taskRepository.addTaskComment('tsk_101', 'Approved', submission1Key)
        ).rejects.toMatchObject({ status: 503 });
        await taskRepository.addTaskComment('tsk_101', 'Approved', submission1Key);

        expect(commentKeys[0]).toBe(submission1Key);
        expect(commentKeys[1]).toBe(submission1Key);

        // Logical submission 2: identical comment text, new intentional submission -> distinct key
        const submission2Key = createIdempotencyKey('task_comment');
        await taskRepository.addTaskComment('tsk_101', 'Approved', submission2Key);

        expect(commentKeys[2]).toBe(submission2Key);
        expect(commentKeys[2]).not.toBe(commentKeys[0]);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });

    it('directly verifies useAddTaskCommentMutation preserves Idempotency-Key across TanStack Query retries', async () => {
      const reactQuery = require('@tanstack/react-query');
      const { useAddTaskCommentMutation } = require('@/features/tasks/hooks/useTasks');
      const seenKeys: string[] = [];
      let attempts = 0;

      const server = http.createServer((req, res) => {
        attempts++;
        seenKeys.push(req.headers['idempotency-key'] as string);
        res.setHeader('Content-Type', 'application/json');
        if (attempts < 3) {
          res.statusCode = 503;
          res.end(JSON.stringify({ title: 'Service Unavailable', status: 503 }));
          return;
        }
        res.statusCode = 201;
        res.end(
          JSON.stringify({
            id: `c_${attempts}`,
            taskId: 'tsk_101',
            author: { id: 'emp_1', name: 'Ashok Rao', designation: 'MD' },
            content: 'Hook retry test',
            createdAtUtc: new Date().toISOString(),
          })
        );
      });

      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;

      const testQueryClient = new QueryClient({
        defaultOptions: {
          mutations: { retry: 2, retryDelay: 0 },
        },
      });

      const React = require('react');
      const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
      const prevDispatcher = internals.H;
      internals.H = {
        useCallback: (fn: unknown) => fn,
        useMemo: (fn: () => unknown) => fn(),
        useRef: (init: unknown) => ({ current: init }),
        useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, () => undefined],
        useEffect: () => undefined,
        useLayoutEffect: () => undefined,
        useDebugValue: () => undefined,
        useSyncExternalStore: (_sub: unknown, getSnap: () => unknown) => getSnap(),
      };

      const useQueryClientSpy = jest
        .spyOn(reactQuery, 'useQueryClient')
        .mockImplementation(() => testQueryClient);
      const useMutationSpy = jest
        .spyOn(reactQuery, 'useMutation')
        .mockImplementation((options: any) => {
          const observer = new MutationObserver(testQueryClient, options);
          return {
            ...observer.getCurrentResult(),
            mutate: observer.mutate,
            mutateAsync: observer.mutate,
          };
        });

      try {
        appConfig.apiBaseUrl = `http://127.0.0.1:${port}`;
        appConfig.useMockApi = false;

        const hook = useAddTaskCommentMutation('tsk_101');
        await hook.mutateAsync('Hook retry test');

        expect(attempts).toBe(3);
        expect(seenKeys).toHaveLength(3);
        expect(seenKeys[0]).toMatch(/^task_comment_/);
        expect(seenKeys[1]).toBe(seenKeys[0]);
        expect(seenKeys[2]).toBe(seenKeys[0]);

        // Second intentional submission with identical text must use a distinct key
        await hook.mutateAsync('Hook retry test');
        expect(seenKeys).toHaveLength(4);
        expect(seenKeys[3]).not.toBe(seenKeys[0]);
      } finally {
        internals.H = prevDispatcher;
        useQueryClientSpy.mockRestore();
        useMutationSpy.mockRestore();
        testQueryClient.clear();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });
});
