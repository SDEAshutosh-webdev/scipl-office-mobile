import * as http from 'http';
import { AddressInfo } from 'net';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { AppError } from '@/core/errors/AppError';
import { queryClient } from '@/core/query/client';
import { queryKeys } from '@/core/query/keys';
import { secureStorage } from '@/core/storage/secureStorage';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { realtimeService } from '@/engines/realtime/realtime.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { attendanceRepository } from '@/features/attendance/repositories/attendance.repository';
import { dashboardRepository } from '@/features/dashboard/repositories/dashboard.repository';
import { divisionRepository } from '@/features/divisions/repositories/division.repository';
import { employeeRepository } from '@/features/employees/repositories/employee.repository';
import { projectRepository } from '@/features/projects/repositories/project.repository';
import { taskRepository } from '@/features/tasks/repositories/task.repository';
import { teamRepository } from '@/features/teams/repositories/team.repository';

describe('Phase 2 Canonical Contracts, Pagination, Transport Switching & Isolation', () => {
  const originalApiBaseUrl = appConfig.apiBaseUrl;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  afterEach(async () => {
    appConfig.apiBaseUrl = originalApiBaseUrl;
    appConfig.useMockApi = true;
    await useSessionStore.getState().signOut();
  });

  describe('OpenAPI Canonical Contract Alignment', () => {
    it('returns canonical DashboardResponse with taskSummary and attendanceSummary', async () => {
      const home = await dashboardRepository.getHomeDashboard('today');
      expect(home.period).toBe('today');
      expect(typeof home.asOfUtc).toBe('string');
      expect(home.taskSummary).toBeDefined();
      expect(home.attendanceSummary).toBeDefined();
      expect(home.dailySummary).toBeDefined();
      expect(Array.isArray(home.divisions)).toBe(true);
      expect(Array.isArray(home.teams)).toBe(true);
      expect(Array.isArray(home.projects)).toBe(true);
      expect(Array.isArray(home.people)).toBe(true);
      expect(Array.isArray(home.needsAttention)).toBe(true);
    });

    it('returns canonical DivisionOverviewResponse from /divisions/{id}/overview', async () => {
      const overview = await divisionRepository.getDivisionOverview('1', 'today');
      expect(overview.resource.id).toBe('1');
      expect(overview.taskSummary).toBeDefined();
      expect(overview.attendanceSummary).toBeDefined();
      expect(Array.isArray(overview.leaders)).toBe(true);
      expect(Array.isArray(overview.people)).toBe(true);
      expect(Array.isArray(overview.teams)).toBe(true);
      expect(Array.isArray(overview.projects)).toBe(true);
      expect(Array.isArray(overview.tasks)).toBe(true);
    });
  });

  describe('Cursor Pagination Across Repositories', () => {
    it('paginates tasks, employees, teams, projects, attendance, timeline, and comments', async () => {
      const tasksP1 = await taskRepository.getTasksPage({ limit: 2 });
      expect(tasksP1.items.length).toBe(2);
      expect(tasksP1.nextCursor).toBe('2');
      const tasksP2 = await taskRepository.getTasksPage({ limit: 2, cursor: tasksP1.nextCursor! });
      expect(tasksP2.items.length).toBeGreaterThan(0);

      const empP1 = await employeeRepository.getEmployeesPage({ limit: 2 });
      expect(empP1.items.length).toBe(2);
      expect(empP1.nextCursor).toBe('2');

      const teamP1 = await teamRepository.getTeamsPage({ limit: 2 });
      expect(teamP1.items.length).toBe(2);
      expect(teamP1.nextCursor).toBe('2');

      const projP1 = await projectRepository.getProjectsPage({ limit: 1 });
      expect(projP1.items.length).toBe(1);
      expect(projP1.nextCursor).toBe('1');

      const attP1 = await attendanceRepository.getRecordsPage({ limit: 2 });
      expect(attP1.items.length).toBe(2);
      expect(attP1.nextCursor).toBe('2');

      const tlP1 = await taskRepository.getTaskTimelinePage('tsk_101', { limit: 2 });
      expect(tlP1.items.length).toBe(2);
      expect(tlP1.nextCursor).toBe('2');

      const cmtP1 = await taskRepository.getTaskCommentsPage('tsk_101', { limit: 1 });
      expect(cmtP1.items.length).toBe(1);
      expect(cmtP1.nextCursor).toBe('1');
    });
  });

  describe('Multi-Identity Authentication & Workspace State Isolation', () => {
    it('supports 3 distinct employee identities with distinct workspaces and task filtering', async () => {
      const phones = [
        { phone: '9822012345', expectedId: 'emp_1', expectedCap: 'admins.manage_delegations' },
        { phone: '9823011223', expectedId: 'emp_101', expectedCap: 'tasks.assign' },
        { phone: '9823044556', expectedId: 'emp_102', expectedCap: 'tasks.close' },
      ];

      for (const p of phones) {
        const tokenRes: any = await apiClient.post('/auth/otp/verify', {
          phone: p.phone,
          otp: '123456',
        });
        expect(tokenRes.user.id).toBe(p.expectedId);

        const workspaces: any[] = await apiClient.get('/me/workspaces');
        expect(workspaces.length).toBeGreaterThan(0);
        await useSessionStore.getState().setUserSession(
          {
            userId: tokenRes.user.id,
            name: tokenRes.user.name,
            phone: tokenRes.user.phone,
            accessToken: tokenRes.accessToken,
            refreshToken: tokenRes.refreshToken,
          },
          workspaces
        );

        expect(useSessionStore.getState().can(p.expectedCap)).toBe(true);

        const assignedToMe = await taskRepository.getTasks({ assignedToId: p.expectedId });
        assignedToMe.forEach((t) => expect(t.assignedTo.id).toBe(p.expectedId));
      }
    });

    it('clears query cache on workspace switch and logout', async () => {
      const tokenRes: any = await apiClient.post('/auth/otp/verify', {
        phone: '9822012345',
        otp: '123456',
      });
      const workspaces: any[] = await apiClient.get('/me/workspaces');
      await useSessionStore.getState().setUserSession(
        {
          userId: tokenRes.user.id,
          name: tokenRes.user.name,
          phone: tokenRes.user.phone,
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
        },
        workspaces
      );

      queryClient.setQueryData(queryKeys.home('1', 'today', 'emp_1'), { cached: true });
      expect(queryClient.getQueryData(queryKeys.home('1', 'today', 'emp_1'))).toBeDefined();

      await useSessionStore.getState().selectWorkspace('2');
      expect(queryClient.getQueryData(queryKeys.home('1', 'today', 'emp_1'))).toBeUndefined();

      queryClient.setQueryData(queryKeys.home('2', 'today', 'emp_1'), { cached: true });
      await useSessionStore.getState().signOut();
      expect(queryClient.getQueryData(queryKeys.home('2', 'today', 'emp_1'))).toBeUndefined();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
    });

    it('isolates delayed responses, pending mutations, persisted storage, subscriptions, and attachments on workspace switch and logout', async () => {
      const tokenRes: any = await apiClient.post('/auth/otp/verify', {
        phone: '9822012345',
        otp: '123456',
      });
      const workspaces: any[] = await apiClient.get('/me/workspaces');
      await useSessionStore.getState().setUserSession(
        {
          userId: tokenRes.user.id,
          name: tokenRes.user.name,
          phone: tokenRes.user.phone,
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
        },
        workspaces
      );

      // 1. Delayed response cancellation on workspace switch
      const inFlightGet = apiClient.get('/dashboard/home');
      const inFlightPost = apiClient.post('/tasks', {
        title: 'Should abort on switch',
        description: 'Aborted',
        priority: 'Normal',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      });
      await useSessionStore.getState().selectWorkspace('2');
      await expect(inFlightGet).rejects.toMatchObject({ status: 499 });
      await expect(inFlightPost).rejects.toMatchObject({ status: 499 });

      // 2. Realtime subscription ignores cross-workspace events
      useNotificationStore.getState().setUnreadCount(1);
      realtimeService.handleEvent({
        workspaceId: '1',
        eventName: 'NotificationReceived',
        entityId: 'n_cross',
        payload: { title: 'Cross-workspace leak' },
      });
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      // 3. Attachment session cleared on workspace switch
      const session = attachmentService.createUploadSession({
        id: 'att_iso_1',
        name: 'report.pdf',
        sizeBytes: 1024,
        mimeType: 'application/pdf',
      });
      expect(attachmentService.getCachedAttachment('att_iso_1')).toBeDefined();
      expect(attachmentService.getUploadSession(session.sessionId)).toBeDefined();

      await useSessionStore.getState().selectWorkspace('1');
      expect(attachmentService.getCachedAttachment('att_iso_1')).toBeUndefined();
      expect(attachmentService.getUploadSession(session.sessionId)).toBeUndefined();

      // 4. Pending outbox mutations, persisted storage, and realtime disconnected on logout
      const { offlineDbAdapter } = require('@/native/adapters/offlineDb.adapter');
      const { offlineService } = require('@/engines/offline/offline.service');
      offlineDbAdapter.setDriverForTesting({
        executeSql: async () => undefined,
        querySql: async () => [],
        executeTransaction: async () => undefined,
      });
      offlineService.resetInitializationForTesting();
      try {
        useSyncStore.getState().setOnlineStatus(false);
        await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Offline task' }, '1');
        expect(useSyncStore.getState().pendingCount).toBe(1);
        expect(await secureStorage.getAccessToken()).toBe(tokenRes.accessToken);

        await useSessionStore.getState().signOut();
      } finally {
        offlineDbAdapter.setDriverForTesting(null);
      }
      expect(useSyncStore.getState().pendingCount).toBe(0);
      expect(useSyncStore.getState().outbox).toHaveLength(0);
      expect(await secureStorage.getAccessToken()).toBeNull();
      expect(await secureStorage.getSessionData()).toBeNull();
      expect(realtimeService.getStatus()).toBe('Disconnected');
      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });

    it('isolates Workspace A -> B -> A switching, logout/relogin across users, and delayed mutation responses', async () => {
      // Login as User 1 (Ashok Rao, emp_1)
      const u1Token: any = await authRepository.verifyOtp('9822012345', '123456');
      const u1Workspaces: any[] = await apiClient.get('/me/workspaces');
      await useSessionStore.getState().setUserSession(
        {
          userId: u1Token.user.id,
          name: u1Token.user.name,
          phone: u1Token.user.phone,
          accessToken: u1Token.accessToken,
          refreshToken: u1Token.refreshToken,
        },
        u1Workspaces
      );

      // Workspace A ('1') -> B ('2') -> A ('1')
      queryClient.setQueryData(queryKeys.home('1', 'today', 'emp_1'), { marker: 'wsA' });
      await useSessionStore.getState().selectWorkspace('2');
      expect(apiClient.getWorkspaceId()).toBe('2');
      expect(queryClient.getQueryData(queryKeys.home('1', 'today', 'emp_1'))).toBeUndefined();

      queryClient.setQueryData(queryKeys.home('2', 'today', 'emp_1'), { marker: 'wsB' });
      await useSessionStore.getState().selectWorkspace('1');
      expect(apiClient.getWorkspaceId()).toBe('1');
      expect(queryClient.getQueryData(queryKeys.home('2', 'today', 'emp_1'))).toBeUndefined();
      expect(queryClient.getQueryData(queryKeys.home('1', 'today', 'emp_1'))).toBeUndefined();

      // Delayed mutation aborted when workspace switches mid-flight
      const delayedMutation = taskRepository.createTask({
        title: 'Delayed Task Mutation',
        description: 'Should abort on workspace switch',
        priority: 'Normal',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      });
      await useSessionStore.getState().selectWorkspace('2');
      await expect(delayedMutation).rejects.toMatchObject({ status: 499 });

      // Logout -> Relogin as User 2 (Mahesh Gaikwad, emp_101)
      await useSessionStore.getState().signOut();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
      expect(await secureStorage.getAccessToken()).toBeNull();

      const u2Token: any = await authRepository.verifyOtp('9823011223', '123456');
      const u2Workspaces: any[] = await apiClient.get('/me/workspaces');
      await useSessionStore.getState().setUserSession(
        {
          userId: u2Token.user.id,
          name: u2Token.user.name,
          phone: u2Token.user.phone,
          accessToken: u2Token.accessToken,
          refreshToken: u2Token.refreshToken,
        },
        u2Workspaces
      );
      expect(useSessionStore.getState().user?.userId).toBe('emp_101');
      expect(useSessionStore.getState().can('admins.manage_delegations')).toBe(false);
    });

    it('fails closed on auth and token refresh when mock mode is disabled and backend is unavailable', async () => {
      appConfig.apiBaseUrl = 'http://127.0.0.1:1';
      appConfig.useMockApi = false;
      await secureStorage.saveTokens('expired_access', 'expired_refresh');

      await expect(authRepository.requestOtp('9822012345')).rejects.toBeInstanceOf(AppError);
      await expect(authRepository.verifyOtp('9822012345', '123456')).rejects.toBeInstanceOf(AppError);

      const refreshed = await useSessionStore.getState().refreshAccessToken();
      expect(refreshed).toBeNull();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
    });
  });

  describe('Mock-to-Real Transport Switching & Fail-Closed Error', () => {
    const originalBaseUrl = appConfig.apiBaseUrl;

    afterEach(() => {
      appConfig.apiBaseUrl = originalBaseUrl;
      appConfig.useMockApi = true;
    });

    it('routes repository calls to real HTTP server when mock mode is disabled and never falls back on error', async () => {
      const recordedRequests: { url: string; workspaceId?: string; auth?: string }[] = [];
      let shouldFail = false;

      const server = http.createServer((req, res) => {
        recordedRequests.push({
          url: req.url || '',
          workspaceId: req.headers['x-workspace-id'] as string | undefined,
          auth: req.headers.authorization,
        });

        res.setHeader('Content-Type', 'application/json');
        if (shouldFail) {
          res.statusCode = 503;
          res.end(
            JSON.stringify({
              title: 'Service Unavailable',
              status: 503,
              detail: 'Real backend temporarily offline',
            })
          );
          return;
        }

        if (req.url?.startsWith('/dashboard/home')) {
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              period: 'today',
              asOfUtc: '2026-11-28T00:00:00Z',
              taskSummary: {
                total: 99,
                open: 10,
                inProgress: 20,
                underReview: 5,
                qa: 5,
                closed: 55,
                hold: 2,
                reopened: 2,
                completionRate: 56,
              },
              attendanceSummary: {
                total: 10,
                present: 8,
                late: 1,
                absent: 1,
                onLeave: 0,
              },
              dailySummary: {
                assignedToday: 9,
                dueToday: 3,
                myActions: 4,
              },
              divisions: [],
              teams: [],
              projects: [],
              people: [],
              needsAttention: [],
            })
          );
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
        apiClient.setToken('real_test_token');
        apiClient.setWorkspace('ws_real_42');

        const home = await dashboardRepository.getHomeDashboard('today');
        expect(home.taskSummary.total).toBe(99);
        expect(home.dailySummary.assignedToday).toBe(9);
        expect(recordedRequests.length).toBe(1);
        expect(recordedRequests[0].url).toContain('/dashboard/home');
        expect(recordedRequests[0].workspaceId).toBe('ws_real_42');
        expect(recordedRequests[0].auth).toBe('Bearer real_test_token');

        // Fail-closed: HTTP 503 must reject with AppError and never fall back to mock data
        shouldFail = true;
        await expect(dashboardRepository.getHomeDashboard('today')).rejects.toBeInstanceOf(AppError);

        // Switching back to mock mode must NOT hit the HTTP server
        appConfig.useMockApi = true;
        const mockHome = await dashboardRepository.getHomeDashboard('today');
        expect(mockHome.taskSummary.total).not.toBe(99);
        expect(recordedRequests.length).toBe(2);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  });
});
