import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import type { NotificationInbox } from '@/contracts/models';

/** Mirrors TaskApp.Application.DTOs.Notifications.NotificationInboxDto. */
interface NotificationInboxDto {
  unreadCount: number;
  items: Array<{
    id: number;
    eventType: string;
    title: string;
    body?: string | null;
    resourceType?: string | null;
    resourceId?: number | null;
    readAt?: string | null;
    createdDate: string;
  }>;
}

export class NotificationRepository {
  public async getInbox(unreadOnly: boolean = false): Promise<NotificationInbox> {
    const raw = await apiClient.get<unknown>('/api/Notifications', { params: { unreadOnly } });
    const dto = unwrapApiResponse<NotificationInboxDto>(raw);
    return {
      unreadCount: dto.unreadCount,
      items: dto.items.map((n) => ({
        id: String(n.id),
        eventType: n.eventType,
        title: n.title,
        body: n.body ?? '',
        workItemId:
          n.resourceType?.toLowerCase() === 'workitem' && n.resourceId ? String(n.resourceId) : null,
        createdAt: n.createdDate,
        isRead: Boolean(n.readAt),
      })),
    };
  }

  public async markAsRead(id: string): Promise<void> {
    unwrapApiResponse(await apiClient.post<unknown>(`/api/Notifications/${id}/read`), {
      allowNullData: true,
    });
  }

  public async markAllAsRead(): Promise<void> {
    unwrapApiResponse(await apiClient.post<unknown>('/api/Notifications/read-all'), {
      allowNullData: true,
    });
  }
}

export const notificationRepository = new NotificationRepository();
