import { toStatusCodeFilter } from '@/contracts/workItemMappers';
import { apiClient } from '@/core/api/client';
import { refreshPermissions, resetPermissionRefreshForTesting } from '@/engines/session/usePermissionRefresh';
import { useSessionStore } from '@/engines/session/session.service';
import { analyticsRepository } from '@/features/analytics/repositories/analytics.repository';
import { attendanceRepository } from '@/features/attendance/repositories/attendance.repository';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { divisionRepository } from '@/features/divisions/repositories/division.repository';
import { employeeRepository } from '@/features/employees/repositories/employee.repository';
import { financeRepository } from '@/features/finance/repositories/finance.repository';
import { notificationRepository } from '@/features/notifications/repositories/notification.repository';

const ok = (data: unknown) => ({ success: true, statusCode: 200, data });
const mockGet = (data: unknown) => jest.spyOn(apiClient, 'get').mockResolvedValue(ok(data));

describe('Repositories follow the real backend contracts', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reads attendance records page by page, limited to one user when asked', async () => {
    const row = {
      id: 1, userId: 7, employeeName: 'Asha', businessDate: '2026-12-15',
      status: 'Present', checkInTime: '2026-12-15T09:00:00', checkOutTime: null,
    };
    const get = mockGet([row, { ...row, id: 2, status: 'Mystery' }]);
    const page = await attendanceRepository.getRecordsPage({ userId: '7', page: 1, pageSize: 2 });
    expect(get).toHaveBeenCalledWith('/api/Attendance/records', {
      params: expect.objectContaining({ userId: 7, page: 1, pageSize: 2, period: 'today' }),
    });
    expect(page.items.map((r) => r.status)).toEqual(['Present', 'Unknown']);
    expect(page.nextPage).toBe(2);

    mockGet([row]);
    expect((await attendanceRepository.getRecordsPage({ page: 2, pageSize: 2 })).nextPage).toBeNull();
  });

  it('never presents the single placeholder trend point as real data', async () => {
    const get = mockGet({
      period: 'week', availability: 'available', points: [{ date: '2026-12-15', completionPercentage: 0 }],
    });
    expect((await analyticsRepository.getTrends({ period: 'week', divisionId: '3' })).points).toEqual([]);
    expect(get).toHaveBeenCalledWith('/api/Analytics/trends', { params: { period: 'week', divisionId: 3 } });

    mockGet({
      period: 'week', availability: 'available',
      points: [
        { date: '2026-12-14', completionPercentage: 40 },
        { date: '2026-12-15', completionPercentage: null },
      ],
    });
    expect((await analyticsRepository.getTrends({ period: 'week' })).points).toEqual([
      { date: '2026-12-14', value: 40 },
      { date: '2026-12-15', value: null },
    ]);
  });

  it('hides finance percentages the server marks unavailable', async () => {
    mockGet([{
      scopeId: 1, scopeName: 'Konkan', budgetUtilisationPercent: 0, recoveryPercent: 0,
      staffCostSharePercent: 0, availability: 'unavailable',
    }]);
    expect((await financeRepository.getComparison('month'))[0].budgetUtilisationPct).toBeNull();
  });

  it('maps the notification inbox and marks items read with POST', async () => {
    mockGet({
      unreadCount: 1,
      items: [{
        id: 5, eventType: 'task.due_soon', title: 'Due', body: null, resourceType: 'workitem',
        resourceId: 12, readAt: null, createdDate: '2026-12-15T10:00:00',
      }],
    });
    const inbox = await notificationRepository.getInbox(true);
    expect(inbox).toEqual({
      unreadCount: 1,
      items: [expect.objectContaining({ id: '5', body: '', workItemId: '12', isRead: false })],
    });
    const post = jest.spyOn(apiClient, 'post').mockResolvedValue(ok(null));
    await notificationRepository.markAsRead('5');
    await notificationRepository.markAllAsRead();
    expect(post.mock.calls.map((c) => c[0])).toEqual([
      '/api/Notifications/5/read', '/api/Notifications/read-all',
    ]);
  });

  it('builds employees from the directory without inventing attendance or task counts', async () => {
    mockGet({
      items: [{
        userId: 9, employeeCode: 'SC-9', fullName: 'Ravi', email: null, phoneNumber: '', primaryRole: 'Employee',
        divisionId: 2, divisionName: 'Nashik', currentSquadCount: 0,
      }],
      totalCount: 1, pageNumber: 1, pageSize: 100, totalPages: 1, hasPreviousPage: false, hasNextPage: false,
    });
    const employee = await employeeRepository.findEmployee('9', 'SC-9');
    expect(employee?.name).toBe('Ravi');
    expect(employee?.todayAttendance).toBeUndefined();
    expect(employee?.openTasksCount).toBeUndefined();
    expect(await employeeRepository.findEmployee('10', 'SC-9')).toBeNull();
  });

  it('loads the division overview from the dashboard API', async () => {
    const get = mockGet({ scopeId: 3, name: 'Nashik', memberCount: 4, taskKpis: { total: 1 } });
    expect((await divisionRepository.getDivisionOverview('3')).peopleCount).toBe(4);
    expect(get.mock.calls[0][0]).toBe('/api/Dashboard/divisions/3/overview');
  });

  it('translates status filters to real status codes', () => {
    expect(toStatusCodeFilter('Hold')).toBe('ON_HOLD');
    expect(toStatusCodeFilter('Closed')).toBe('CLOSED');
    expect(toStatusCodeFilter('open')).toBeUndefined();
    expect(toStatusCodeFilter('all')).toBeUndefined();
  });
});

describe('Permission refresh', () => {
  const profile = { accountId: '1', effectiveCapabilities: ['tasks.read'] };
  const replaceProfile = jest.fn().mockResolvedValue(undefined);
  const initial = useSessionStore.getState();

  beforeEach(() => {
    resetPermissionRefreshForTesting();
    replaceProfile.mockClear();
    useSessionStore.setState({ isAuthenticated: true, isLocked: false, profile, replaceProfile } as any);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    useSessionStore.setState(initial, true);
  });

  it('applies changed permissions, ignores unchanged ones, and is throttled', async () => {
    const fetch = jest.spyOn(authRepository, 'fetchProfileWithToken');
    fetch.mockResolvedValue({ ...profile } as any);
    expect(await refreshPermissions(100_000)).toBe(false);
    expect(replaceProfile).not.toHaveBeenCalled();

    fetch.mockResolvedValue({ ...profile, effectiveCapabilities: [] } as any);
    expect(await refreshPermissions(110_000)).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);

    expect(await refreshPermissions(200_000)).toBe(true);
    expect(replaceProfile).toHaveBeenCalledTimes(1);
  });
});
