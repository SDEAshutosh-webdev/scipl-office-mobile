import { apiClient } from '@/core/api/client';
import { NotificationItem, TaskActionCode, TaskItem } from '@/contracts/models';

export interface NotificationFilterParams {
  unreadOnly?: boolean;
  actionableOnly?: boolean;
}

export class NotificationRepository {
  public async getNotifications(params?: NotificationFilterParams): Promise<NotificationItem[]> {
    return apiClient.get<NotificationItem[]>('/notifications', { params });
  }

  public async markAsRead(id: string): Promise<void> {
    await apiClient.patch<void>(`/notifications/${id}/read`);
  }

  public async markAllAsRead(): Promise<{ count: number }> {
    return apiClient.post<{ count: number }>('/notifications/read-all');
  }

  public async executeAction(
    id: string,
    actionCode: TaskActionCode
  ): Promise<{ notification: NotificationItem; task: TaskItem }> {
    return apiClient.post<{ notification: NotificationItem; task: TaskItem }>(
      `/notifications/${id}/action`,
      { actionCode }
    );
  }
}

export const notificationRepository = new NotificationRepository();
