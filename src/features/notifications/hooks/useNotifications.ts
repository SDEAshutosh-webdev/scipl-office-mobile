import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { notificationRepository } from '../repositories/notification.repository';

export const useNotificationInboxQuery = (unreadOnly: boolean = false) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: queryKeys.notificationList(organisationId, { unreadOnly }, accountId, permissionGeneration),
    queryFn: async () => {
      const generation = sessionService.getSessionGeneration();
      const inbox = await notificationRepository.getInbox(unreadOnly);
      if (sessionService.getSessionGeneration() === generation) {
        useNotificationStore.getState().setUnreadCount(inbox.unreadCount);
      }
      return inbox;
    },
    enabled: Boolean(isAuthenticated && organisationId && accountId),
  });
};

/** Marks one notification as read, or all of them when no id is given. */
export const useMarkNotificationsReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id?: string) => {
      const organisationId = useSessionStore.getState().organisationId;
      const generation = sessionService.getSessionGeneration();
      if (id) await notificationRepository.markAsRead(id);
      else await notificationRepository.markAllAsRead();
      return { organisationId, generation };
    },
    onSuccess: ({ organisationId, generation }) => {
      if (sessionService.getSessionGeneration() !== generation) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications(organisationId) });
    },
  });
};
