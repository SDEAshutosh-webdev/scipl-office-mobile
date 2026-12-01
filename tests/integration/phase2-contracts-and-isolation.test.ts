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
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Phase 2 Canonical Contracts, Pagination, Transport Switching & Isolation', () => {
  const originalApiBaseUrl = appConfig.apiBaseUrl;

  beforeAll(() => {
    appConfig.useMockApi = true;
  });

  beforeEach(() => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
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
        { phone: '+919820000001', expectedId: 'emp-md-01', expectedCap: 'tasks.assign' },
        { phone: '+919820000002', expectedId: 'emp-dm-01', expectedCap: 'tasks.assign' },
        { phone: '+919820000004', expectedId: 'emp-emp-01', expectedCap: 'dashboard.read' },
      ];

      for (const p of phones) {
        const tokenRes: any = await apiClient.post('/auth/otp/verify', {
          phone: p.phone,
          otp: '123456',
        });
        expect(tokenRes.user.id).toBe(p.expectedId);

        const profile: any = await authRepository.fetchProfileWithToken(tokenRes.accessToken);
        expect(profile.employeeId).toBe(p.expectedId);
        await useSessionStore.getState().activateSession(
          {
            accessToken: tokenRes.accessToken,
            refreshToken: tokenRes.refreshToken,
            source: 'mock',
          },
          profile
        );

        expect(useSessionStore.getState().capabilities.length).toBeGreaterThan(0);

        const assignedToMe = await taskRepository.getTasks({ assignedToId: p.expectedId });
        assignedToMe.forEach((t) => expect(t.assignedTo.id).toBe(p.expectedId));
      }
    });

    it('clears query cache on account switch and logout', async () => {
      const tokenRes: any = await apiClient.post('/auth/otp/verify', {
        phone: '+919820000001',
        otp: '123456',
      });
      const profile: any = await authRepository.fetchProfileWithToken(tokenRes.accessToken);
      await useSessionStore.getState().activateSession(
        {
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
          source: 'mock',
        },
        profile
      );

      queryClient.setQueryData(queryKeys.home('org-scipl', 'today', 'emp-md-01'), { cached: true });
      expect(queryClient.getQueryData(queryKeys.home('org-scipl', 'today', 'emp-md-01'))).toBeDefined();

      await useSessionStore.getState().signOut();
      expect(queryClient.getQueryData(queryKeys.home('org-scipl', 'today', 'emp-md-01'))).toBeUndefined();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
    });

    it('isolates delayed responses, pending mutations, persisted storage, subscriptions, and attachments on account switch and logout', async () => {
      const tokenRes: any = await apiClient.post('/auth/otp/verify', {
        phone: '+919820000001',
        otp: '123456',
      });
      const profile: any = await authRepository.fetchProfileWithToken(tokenRes.accessToken);
      await useSessionStore.getState().activateSession(
        {
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
          source: 'mock',
        },
        profile
      );

      // 1. Delayed response cancellation on signOut
      const inFlightGet = apiClient.get('/dashboard/home');
      const inFlightPost = apiClient.post('/tasks', {
        title: 'Should abort on signOut',
        description: 'Aborted',
        priority: 'Normal',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      });
      await useSessionStore.getState().signOut();
      await expect(inFlightGet).rejects.toMatchObject({ status: 499 });
      await expect(inFlightPost).rejects.toMatchObject({ status: 499 });

      await useSessionStore.getState().activateSession(
        {
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
          source: 'mock',
        },
        profile
      );

      // 2. Realtime subscription ignores cross-organisation events
      useNotificationStore.getState().setUnreadCount(1);
      realtimeService.handleEvent({
        workspaceId: 'other-org',
        eventName: 'NotificationReceived',
        entityId: 'n_cross',
        payload: { title: 'Cross-organisation leak' },
      });
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      // 3. Attachment session cleared on signOut
      const session = attachmentService.createUploadSession({
        id: 'att_iso_1',
        name: 'report.pdf',
        sizeBytes: 1024,
        mimeType: 'application/pdf',
      });
      expect(attachmentService.getCachedAttachment('att_iso_1')).toBeDefined();
      expect(attachmentService.getUploadSession(session.sessionId)).toBeDefined();

      await useSessionStore.getState().signOut();
      expect(attachmentService.getCachedAttachment('att_iso_1')).toBeUndefined();
      expect(attachmentService.getUploadSession(session.sessionId)).toBeUndefined();

      await useSessionStore.getState().activateSession(
        {
          accessToken: tokenRes.accessToken,
          refreshToken: tokenRes.refreshToken,
          source: 'mock',
        },
        profile
      );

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
        await useSyncStore.getState().enqueueMutation('/tasks', { title: 'Offline task' }, useSessionStore.getState().organisationId);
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

    it('isolates logout/relogin across users and aborts delayed mutation responses', async () => {
      // Login as User 1 (MD)
      const u1Token: any = await authRepository.verifyOtp('+919820000001', '123456');
      const u1Profile: any = await authRepository.fetchProfileWithToken(u1Token.accessToken, u1Token.user.accountId);
      await useSessionStore.getState().activateSession(
        {
          accessToken: u1Token.accessToken,
          refreshToken: u1Token.refreshToken,
          source: 'mock',
        },
        u1Profile
      );

      queryClient.setQueryData(queryKeys.home('org-scipl', 'today', 'emp-md-01'), { marker: 'u1' });

      // Delayed mutation aborted when signing out mid-flight
      const delayedMutation = taskRepository.createTask({
        title: 'Delayed Task Mutation',
        description: 'Should abort on signOut',
        priority: 'Normal',
        dueAtUtc: new Date().toISOString(),
        recipient: { employeeId: 'emp_101' },
      });
      await useSessionStore.getState().signOut();
      await expect(delayedMutation).rejects.toMatchObject({ status: 499 });

      expect(queryClient.getQueryData(queryKeys.home('org-scipl', 'today', 'emp-md-01'))).toBeUndefined();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
      expect(await secureStorage.getAccessToken()).toBeNull();

      // Relogin as User 2 (Ordinary Employee)
      const u2Token: any = await authRepository.verifyOtp('+919820000004', '123456');
      const u2Profile: any = await authRepository.fetchProfileWithToken(u2Token.accessToken, u2Token.user.accountId);
      await useSessionStore.getState().activateSession(
        {
          accessToken: u2Token.accessToken,
          refreshToken: u2Token.refreshToken,
          source: 'mock',
        },
        u2Profile
      );
      expect(useSessionStore.getState().user?.userId).toBe('emp-emp-01');
      expect(useSessionStore.getState().canSee('admin.view')).toBe(false);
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
        apiClient.setOrganisation('org_real_42');

        const home = await dashboardRepository.getHomeDashboard('today');
        expect(home.taskSummary.total).toBe(99);
        expect(home.dailySummary.assignedToday).toBe(9);
        expect(recordedRequests.length).toBe(1);
        expect(recordedRequests[0].url).toContain('/dashboard/home');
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
