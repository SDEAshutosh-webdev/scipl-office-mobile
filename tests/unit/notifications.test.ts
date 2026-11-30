import { mockTransport } from '@/core/api/mockTransport';
import {
  useNotificationStore,
  notificationEngine,
} from '@/engines/notifications/notification.service';
import { notificationAdapter } from '@/native/adapters/notification.adapter';
import { useSessionStore } from '@/engines/session/session.service';

describe('Notifications System and Actionable Approvals', () => {
  beforeEach(() => {
    useNotificationStore.setState({ unreadCount: 2 });
  });

  it('lists mock notifications correctly', () => {
    const all = mockTransport.listNotifications();
    expect(all.length).toBeGreaterThanOrEqual(4);

    const unread = mockTransport.listNotifications({ unreadOnly: true });
    expect(unread.every((n) => !n.isRead)).toBe(true);

    const actionable = mockTransport.listNotifications({ actionableOnly: true });
    expect(actionable.every((n) => n.actionable)).toBe(true);
  });

  it('marks a notification as read and updates count', () => {
    const unreadBefore = mockTransport.getUnreadNotificationCount();
    const updated = mockTransport.markNotificationAsRead('notif_1');

    expect(updated.isRead).toBe(true);
    expect(mockTransport.getUnreadNotificationCount()).toBe(Math.max(0, unreadBefore - 1));
  });

  it('executes actionable approval on task and deactivates notification action', () => {
    const result = mockTransport.executeNotificationAction('notif_1', 'approveReview');

    expect(result.notification.isRead).toBe(true);
    expect(result.notification.actionable).toBe(false);
    expect(result.task.status).toBe('QA');
  });

  it('marks all notifications as read in batch', () => {
    const result = mockTransport.markAllNotificationsAsRead();
    expect(result.count).toBeGreaterThanOrEqual(0);
    expect(mockTransport.getUnreadNotificationCount()).toBe(0);
  });

  it('enforces native permission, safe deep-link parsing, capability auth, deduplication, and device registration', async () => {
    jest.restoreAllMocks();
    notificationEngine.resetForSessionChange();

    // 1. Safe deep-link parsing rejects traversal and untrusted schemes
    expect(notificationEngine.parseSafeDeepLink('https://evil.test/tasks/1').valid).toBe(false);
    expect(notificationEngine.parseSafeDeepLink('javascript:alert(1)').valid).toBe(false);
    expect(notificationEngine.parseSafeDeepLink('sciploffice://tasks/../etc').valid).toBe(false);
    expect(notificationEngine.parseSafeDeepLink('sciploffice://tasks/tsk_101')).toEqual({
      valid: true,
      target: { route: 'TaskDetail', params: { taskId: 'tsk_101' } },
    });

    // 2. Unauthenticated or locked session blocks deep-link navigation
    await useSessionStore.getState().signOut();
    expect(
      notificationEngine.resolveAuthorizedNavigation('sciploffice://tasks/tsk_101', '1').valid
    ).toBe(false);

    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_not_1',
        name: 'Notif User',
        phone: '+919000000190',
        accessToken: 'tok_n',
        refreshToken: 'rt_n',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'EMP',
          roleLabel: 'Employee',
          scopeKind: 'Division',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );

    useSessionStore.getState().lockApp();
    expect(
      notificationEngine.resolveAuthorizedNavigation('sciploffice://tasks/tsk_101', '1').valid
    ).toBe(false);
    useSessionStore.setState({ isLocked: false });

    // 3. Deduplication & workspace isolation on incoming push
    const first = notificationEngine.handleIncomingNotification(
      {
        id: 'push_1',
        workspaceId: '1',
        title: 'Task Assigned',
        deepLink: 'sciploffice://tasks/tsk_101',
      },
      'tapped'
    );
    expect(first.accepted).toBe(true);
    expect(first.navigationTarget).toEqual({ route: 'TaskDetail', params: { taskId: 'tsk_101' } });

    const dup = notificationEngine.handleIncomingNotification(
      { id: 'push_1', workspaceId: '1', title: 'Task Assigned' },
      'foreground'
    );
    expect(dup.accepted).toBe(false);

    const wrongWs = notificationEngine.handleIncomingNotification(
      { id: 'push_2', workspaceId: '2', title: 'Other WS' },
      'background'
    );
    expect(wrongWs.accepted).toBe(false);

    // 4. Native permission + typed device registration + cleanup on signOut
    jest.spyOn(notificationAdapter, 'getPermissionStatus').mockResolvedValue('granted');
    const unregisterMock = jest.fn().mockResolvedValue(undefined);
    notificationEngine.setRegistrationProvider({
      registerDevice: jest.fn().mockResolvedValue({
        deviceToken: 'dev_tok_1',
        registeredAtUtc: new Date().toISOString(),
      }),
      unregisterDevice: unregisterMock,
    });
    expect(await notificationEngine.registerDeviceIfAuthorized()).toBe('dev_tok_1');
    await useSessionStore.getState().signOut();
    expect(unregisterMock).toHaveBeenCalledWith('dev_tok_1');
    notificationEngine.setRegistrationProvider(null);
  });

  it('allows tapping a notification previously delivered in foreground and enforces divisions.read', async () => {
    const { useSessionStore } = require('@/engines/session/session.service');
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_notif_2',
        name: 'Notif Tap Tester',
        phone: '+919000000199',
        accessToken: 'tok_n2',
        refreshToken: 'rt_n2',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'EMP',
          roleLabel: 'Employee',
          scopeKind: 'Division',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );

    const delivered = notificationEngine.handleIncomingNotification(
      { id: 'push_fg_1', workspaceId: '1', title: 'Assigned', deepLink: 'sciploffice://tasks/tsk_99' },
      'foreground'
    );
    expect(delivered.accepted).toBe(true);

    const tapped = notificationEngine.handleIncomingNotification(
      { id: 'push_fg_1', workspaceId: '1', title: 'Assigned', deepLink: 'sciploffice://tasks/tsk_99' },
      'tapped'
    );
    expect(tapped.accepted).toBe(true);
    expect(tapped.navigationTarget).toEqual({ route: 'TaskDetail', params: { taskId: 'tsk_99' } });

    // DivisionDetail requires divisions.read, not merely tasks.read
    expect(notificationEngine.resolveAuthorizedNavigation('sciploffice://divisions/1', '1')).toEqual({
      valid: false,
      reason: 'Missing divisions.read capability.',
    });
  });
});
