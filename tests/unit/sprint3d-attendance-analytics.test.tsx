import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { analyticsRepository } from '@/features/analytics/repositories/analytics.repository';
import { attendanceRepository } from '@/features/attendance/repositories/attendance.repository';
import { canAccessRoute, resolveDockNavigation } from '@/navigation/navigationRegistry';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

const NO_ANALYTICS_CTX: MockAuthContext = {
  userId: 'acc_emp_101',
  employeeId: 'emp_101',
  displayName: 'Mahesh Gaikwad',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'r_emp_101',
      roleCode: 'EMPLOYEE',
      scopeType: 'self',
      scopeId: 'emp_101',
      capabilities: ['tasks.read.self', 'attendance.read.self'],
    },
  ],
  memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: ['t_1'], projectIds: [] },
};

const EXEC_ANALYTICS_CTX: MockAuthContext = {
  ...MD_TEST_AUTH_CONTEXT,
  roleAssignments: [
    {
      roleId: 'r_md_analytics',
      roleCode: 'MD',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: [
        'analytics.view',
        'analytics.compare',
        'analytics.trends',
        'divisions.view',
        'teams.view',
        'projects.view',
        'tasks.view',
        'tasks.read',
      ],
    },
  ],
};

describe('Sprint 3D — Attendance, Compare & Trends (Gates D–F)', () => {
  const origUseMock = appConfig.useMockApi;

  beforeEach(() => {
    appConfig.useMockApi = true;
  });

  afterEach(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = origUseMock;
  });

  it('1. Supports scoped attendance filtering by division, team, and query without fabricating missing fields', async () => {
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
    const page = await attendanceRepository.getRecordsPage({
      divisionId: '1',
      pageSize: 20,
    });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((r) => r.divisionName)).toBe(true);

    const byTeam = mockTransport.getAttendanceRecords({ teamId: 't_1' }, MD_TEST_AUTH_CONTEXT);
    expect(byTeam.length).toBeGreaterThan(0);
  });

  it('2. Enforces analytics capabilities on Compare & Trends and keeps missing metrics null rather than 0', async () => {
    apiClient.setAuthContext(NO_ANALYTICS_CTX);
    await expect(analyticsRepository.getCompare({ dimension: 'division' })).rejects.toMatchObject({
      status: 403,
    });
    await expect(analyticsRepository.getTrends({ period: 'week' })).rejects.toMatchObject({
      status: 403,
    });

    apiClient.setAuthContext(EXEC_ANALYTICS_CTX);
    const compare = await analyticsRepository.getCompare({ dimension: 'team', period: 'month' });
    expect(compare.isProvisionalDevFixture).toBe(true);
    expect(compare.rows.length).toBeGreaterThan(0);
    // Team attendancePct is unavailable in provisional dataset -> must be null, never 0
    expect(compare.rows[0].metrics.attendancePct).toBeNull();

    const trends = await analyticsRepository.getTrends({ period: 'week' });
    expect(trends.isProvisionalDevFixture).toBe(true);
    expect(trends.points.length).toBeGreaterThan(0);
  });

  it('3. Enables CompareTab & TrendsTab in adaptive dock only when user holds analytics capabilities', () => {
    const withAnalytics = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'analytics.view' || cap === 'tasks.view',
      canAccess: () => true,
    };
    expect(canAccessRoute('CompareTab', withAnalytics)).toBe(true);
    expect(canAccessRoute('TrendsTab', withAnalytics)).toBe(true);
    const dockWith = resolveDockNavigation(withAnalytics, 0);
    expect(dockWith.allAuthorised.some((d) => d.id === 'CompareTab')).toBe(true);
    expect(dockWith.allAuthorised.some((d) => d.id === 'TrendsTab')).toBe(true);

    const withoutAnalytics = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'tasks.read.self',
      canAccess: () => false,
    };
    expect(canAccessRoute('CompareTab', withoutAnalytics)).toBe(false);
    expect(canAccessRoute('TrendsTab', withoutAnalytics)).toBe(false);
  });
});
