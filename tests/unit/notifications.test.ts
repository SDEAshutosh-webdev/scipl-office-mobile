import { mockTransport } from '@/core/api/mockTransport';
import { useNotificationStore } from '@/engines/notifications/notification.service';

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
});
