import React from 'react';
import { Animated, Dimensions, Keyboard } from 'react-native';
import {
  canAccessRoute,
  resolveDockNavigation,
} from '@/navigation/navigationRegistry';
import { RouteGuard } from '@/navigation/RouteGuard';
import { getDockClearance, DOCK_CLEARANCE_HEIGHT } from '@/design-system/tokens/motion';
import { queryKeys } from '@/core/query/keys';
import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { appConfig } from '@/core/config';
import { useSessionStore } from '@/engines/session/session.service';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { OFFLINE_MIGRATIONS } from '@/engines/offline/offline.migrations';
import { i18n } from '@/i18n';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 20, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

describe('Gate F — Unified Navigation, Dock, Ownership & Security Closure (14 Tests)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    i18n.setLanguage('en');
    appConfig.useMockApi = true;
  });

  it('1. Combined executive and team-lead permissions yield union of authorised dock destinations without hiding People/Attendance', () => {
    const res = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: 'org-scipl',
        canSee: (cap) =>
          [
            'dashboard.view',
            'divisions.view',
            'tasks.view',
            'tasks.assign',
            'teams.view',
            'employees.view',
            'attendance.view',
            'notifications.view',
          ].includes(cap),
        canAccess: () => true,
      },
      2
    );

    expect(res.allAuthorised.map((d) => d.id)).toEqual([
      'HomeTab',
      'TasksTab',
      'AttendanceTab',
      'PeopleTab',
      'AlertsTab',
      'ProfileTab',
    ]);
    expect(res.hasOverflow).toBe(true);
    expect(res.primaryItems).toHaveLength(4);
    expect(res.overflowItems.map((i) => i.id)).toEqual(['AlertsTab', 'ProfileTab']);
  });

  it('2. Unrelated permissions (dashboard.view, divisions.view) do NOT grant Alerts, Compare, Trends, People, Attendance, or Tasks', () => {
    const auth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'dashboard.view' || cap === 'divisions.view',
      canAccess: () => true,
    };

    const dock = resolveDockNavigation(auth, 5);
    expect(dock.allAuthorised.map((i) => i.id)).toEqual(['HomeTab', 'ProfileTab']);
    expect(canAccessRoute('AlertsTab', auth)).toBe(false);
    expect(canAccessRoute('CompareTab', auth)).toBe(false);
    expect(canAccessRoute('TrendsTab', auth)).toBe(false);
    expect(canAccessRoute('PeopleTab', auth)).toBe(false);
    expect(canAccessRoute('AttendanceTab', auth)).toBe(false);
    expect(canAccessRoute('TasksTab', auth)).toBe(false);
  });

  it('3. Independent route guards deny unauthorised direct protected-route navigation and allow authorised routes', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap) => cap === 'dashboard.view',
      canAccess: () => false,
    });

    const authSnapshot = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => cap === 'dashboard.view',
      canAccess: () => false,
    };
    expect(canAccessRoute('AdminMatrix', authSnapshot)).toBe(false);
    expect(canAccessRoute('BulkAssign', authSnapshot)).toBe(false);
    expect(canAccessRoute('NotificationInbox', authSnapshot)).toBe(false);
    expect(canAccessRoute('DivisionDetail', authSnapshot)).toBe(true);
    expect(typeof RouteGuard).toBe('function');
  });

  it('4. Permission revocation removes nested & tab route access immediately', () => {
    let caps = new Set(['tasks.view', 'tasks.assign.bulk', 'admin.view']);
    const auth = {
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap: string) => caps.has(cap),
      canAccess: () => false,
    };

    expect(canAccessRoute('BulkAssign', auth)).toBe(true);
    expect(canAccessRoute('AdminMatrix', auth)).toBe(true);

    // Revoke admin.view and tasks.assign.bulk
    caps = new Set(['tasks.view']);
    expect(canAccessRoute('BulkAssign', auth)).toBe(false);
    expect(canAccessRoute('AdminMatrix', auth)).toBe(false);
    expect(canAccessRoute('TaskList', auth)).toBe(true);
  });

  it('5. Dock clearance helper provides consistent clearance above floating dock + safe-area insets', () => {
    expect(DOCK_CLEARANCE_HEIGHT).toBe(96);
    expect(getDockClearance(0)).toBe(104); // max(0, 8) + 96
    expect(getDockClearance(24)).toBe(120); // 24 + 96
  });

  it('6. Small-width (320px), Marathi labels, and Animated.timing APIs remain valid', () => {
    i18n.setLanguage('mr');
    expect(i18n.t('nav.home')).toBe('मुख्यपृष्ठ');
    expect(i18n.t('nav.more')).toBe('अधिक');
    expect(typeof Animated.timing).toBe('function');
    expect(typeof Keyboard.addListener).toBe('function');
    expect(Dimensions.get('window').width).toBeGreaterThan(0);
  });

  it('7. Idempotent retry after successful state transition returns cached result, rejects conflicting payload (409) & revoked actor (403)', () => {
    const task = mockTransport.createTask(
      {
        title: 'Idempotent Retry Task',
        description: 'Verify retry after transition',
        priority: 'Normal',
        dueAtUtc: new Date(Date.now() + 86400_000).toISOString(),
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      },
      MD_TEST_AUTH_CONTEXT
    );

    const idemKey = `idem-retry-${Date.now()}`;
    const first = mockTransport.executeTaskAction(
      task.id,
      { code: 'start' },
      { ifMatch: task.rowVersion, idempotencyKey: idemKey },
      MD_TEST_AUTH_CONTEXT
    );
    expect(first.status).toBe('InProgress');

    // Retry same 'start' with same idempotencyKey AFTER task already transitioned to InProgress -> succeeds idempotently!
    const retried = mockTransport.executeTaskAction(
      task.id,
      { code: 'start' },
      { ifMatch: task.rowVersion, idempotencyKey: idemKey },
      MD_TEST_AUTH_CONTEXT
    );
    expect(retried.status).toBe('InProgress');

    // Conflicting payload with same key -> 409
    expect(() =>
      mockTransport.executeTaskAction(
        task.id,
        { code: 'start', reason: 'conflicting-reason' },
        { ifMatch: first.rowVersion, idempotencyKey: idemKey },
        MD_TEST_AUTH_CONTEXT
      )
    ).toThrow(/different action payload|conflict/i);

    // Unauthorised / revoked actor with same key -> 403
    const revokedCtx: MockAuthContext = {
      userId: 'acc_revoked',
      employeeId: 'emp_999',
      organisationId: 'org-scipl',
      roleAssignments: [],
      memberships: { organisationId: 'org-scipl', divisionIds: [], teamIds: [], projectIds: [] },
    };
    expect(() =>
      mockTransport.executeTaskAction(
        task.id,
        { code: 'start' },
        { ifMatch: first.rowVersion, idempotencyKey: idemKey },
        revokedCtx
      )
    ).toThrow(/outside your authorised scope|forbidden/i);
  });

  it('8. Atomic bulk creation supports bulk-only capability and prevents partial creation on mixed-scope recipients', () => {
    const bulkOnlyCtx: MockAuthContext = {
      userId: 'acc_bulk_div1',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      displayName: 'Bulk Assigner Div 1',
      roleAssignments: [
        {
          roleId: 'r_bulk',
          roleCode: 'BULK_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.assign.bulk', 'tasks.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    const beforeCount = mockTransport.listTasks({}, MD_TEST_AUTH_CONTEXT).length;

    // Mixed scope: emp_101 (div 1) + emp_102 (div 2) -> must fail 403 with ZERO tasks created
    expect(() =>
      mockTransport.bulkCreateTasks(
        {
          title: 'Atomic Mixed Bulk',
          description: 'Should roll back completely',
          priority: 'Normal',
          dueAtUtc: new Date(Date.now() + 86400_000).toISOString(),
          recipients: [{ employeeId: 'emp_101' }, { employeeId: 'emp_102' }],
        },
        bulkOnlyCtx
      )
    ).toThrow(/do not have permission/i);
    expect(mockTransport.listTasks({}, MD_TEST_AUTH_CONTEXT).length).toBe(beforeCount);

    // Purely in-scope recipients with tasks.assign.bulk-only capability -> succeeds atomically!
    const created = mockTransport.bulkCreateTasks(
      {
        title: 'Bulk-Only Capability Task',
        description: 'Only tasks.assign.bulk granted',
        priority: 'Normal',
        dueAtUtc: new Date(Date.now() + 86400_000).toISOString(),
        recipients: [{ employeeId: 'emp_101' }],
      },
      bulkOnlyCtx
    );
    expect(created).toHaveLength(1);
    expect(mockTransport.listTasks({}, MD_TEST_AUTH_CONTEXT).length).toBe(beforeCount + 1);
  });

  it('9. Same-organisation notification recipient isolation prevents cross-employee access', () => {
    const mdCtx: MockAuthContext = { ...MD_TEST_AUTH_CONTEXT, employeeId: 'emp-md-01' };
    const emp102Ctx: MockAuthContext = {
      userId: 'acc_emp_102',
      employeeId: 'emp_102',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_emp',
          roleCode: 'EMP',
          scopeType: 'self',
          scopeId: 'emp_102',
          capabilities: ['notifications.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['2'], teamIds: [], projectIds: [] },
    };

    const mdNotifs = mockTransport.listNotifications({}, mdCtx);
    const emp102Notifs = mockTransport.listNotifications({}, emp102Ctx);

    expect(mdNotifs.some((n) => n.id === 'notif_emp_102')).toBe(false);
    expect(emp102Notifs.some((n) => n.id === 'notif_emp_102')).toBe(true);
    expect(emp102Notifs.some((n) => n.id === 'notif_1')).toBe(false);
    expect(() => mockTransport.markNotificationAsRead('notif_emp_102', mdCtx)).toThrow(/not found/i);
  });

  it('10. Read-only actor is rejected on addComment (403) and unsupported action codes are rejected (400)', () => {
    const readOnlyCtx: MockAuthContext = {
      userId: 'acc_readonly',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_ro',
          roleCode: 'READER',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: ['tasks.view', 'tasks.read.self'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(() =>
      mockTransport.addComment('tsk_101', 'Unauthorized comment', readOnlyCtx)
    ).toThrow(/permission to comment/i);

    expect(() =>
      mockTransport.executeTaskAction(
        'tsk_101',
        { code: 'invalid_action_xyz' as any },
        undefined,
        MD_TEST_AUTH_CONTEXT
      )
    ).toThrow(/unsupported task action code/i);
  });

  it('11. Notification PATCH /notifications/:id/read forwards authentication and fails closed when unauthenticated', async () => {
    apiClient.setAuthContext(null);
    await expect(apiClient.patch('/notifications/notif_1/read')).rejects.toMatchObject({
      status: 401,
    });

    apiClient.setAuthContext({ ...MD_TEST_AUTH_CONTEXT, employeeId: 'emp-md-01' });
    const updated = await apiClient.patch<{ isRead: boolean }>('/notifications/notif_1/read');
    expect(updated.isRead).toBe(true);
    apiClient.setAuthContext(null);
  });

  it('12. Reconciled list/summary filters reject forbidden divisionId (403) and malformed date/timeZone inputs (400)', () => {
    const div1OnlyCtx: MockAuthContext = {
      userId: 'acc_div1',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      roleAssignments: [
        {
          roleId: 'r_div1',
          roleCode: 'DIV_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    expect(() => mockTransport.listTasks({ divisionId: '2' }, div1OnlyCtx)).toThrow(/forbidden|outside your authorised/i);
    expect(() => mockTransport.getTaskSummary({ divisionId: '2' }, div1OnlyCtx)).toThrow(/outside your authorised|forbidden/i);

    expect(() =>
      mockTransport.listTasks({ timeZone: 'Invalid/Timezone_XYZ' }, MD_TEST_AUTH_CONTEXT)
    ).toThrow(/invalid timezone/i);
    expect(() =>
      mockTransport.getTaskSummary({ from: 'not-a-date' }, MD_TEST_AUTH_CONTEXT)
    ).toThrow(/malformed 'from'/i);
    expect(() =>
      mockTransport.getTaskSummary(
        { from: '2026-12-10T00:00:00Z', to: '2026-12-01T00:00:00Z' },
        MD_TEST_AUTH_CONTEXT
      )
    ).toThrow(/cannot be later than/i);
  });

  it('13. Cache isolation keys, cold-start missing-expiry token rejection (401), and fail-closed attachment existence', async () => {
    const k1 = queryKeys.taskDetail('org-scipl', 'tsk_101', 'acc_1', 1);
    const k2 = queryKeys.taskDetail('org-scipl', 'tsk_101', 'acc_1', 2);
    const c1 = queryKeys.taskComments('org-scipl', 'tsk_101', 'acc_1', 1);
    const e1 = queryKeys.employeeDetail('org-scipl', 'emp_101', 'acc_1', 1);
    const n1 = queryKeys.notificationList('org-scipl', { tab: 'all' }, 'acc_1', 1);
    expect(k1).not.toEqual(k2);
    expect(c1).toContain('perm:1');
    expect(e1).toContain('acc_1');
    expect(n1).toContain('perm:1');

    // Cold-start mock token without _exp_ must fail closed with 401
    apiClient.setToken('mock_jwt_token_acc-md-01_1700000000_noexp');
    await expect(apiClient.get('/me')).rejects.toMatchObject({ status: 401 });
    apiClient.setToken(null);

    // verifyAttachmentExists fails closed when native check returns null (unavailable)
    jest.spyOn(attachmentAdapter, 'privateFileExists').mockResolvedValue(null);
    expect(await attachmentService.verifyAttachmentExists('file:///private/missing_check.pdf')).toBe(false);
  });

  it('14. Historical SQLite v5 workspace_id and is_legacy columns are preserved in OFFLINE_MIGRATIONS', () => {
    const allSql = OFFLINE_MIGRATIONS.flatMap((m) => m.statements.map((s) => s.sql)).join('\n');
    expect(allSql).toContain('workspace_id');
    expect(allSql).toContain('is_legacy');
  });
});
