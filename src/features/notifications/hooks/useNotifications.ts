import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskActionCode } from '@/contracts/models';
import {
  NotificationFilterParams,
  notificationRepository,
} from '../repositories/notification.repository';

export const useNotificationsQuery = (
  tab: 'all' | 'unread' | 'actionable',
  params?: NotificationFilterParams
) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.notificationList(activeWorkspaceId, { tab }),
    queryFn: () => notificationRepository.getNotifications(params),
  });
};

export const useMarkAllNotificationsReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await notificationRepository.markAllAsRead();
      return { result, sourceWorkspaceId };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(sourceWorkspaceId) });
    },
  });
};

export const useNotificationActionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; actionCode: TaskActionCode }) => {
      const sourceWorkspaceId = useSessionStore.getState().activeWorkspaceId;
      const result = await notificationRepository.executeAction(vars.id, vars.actionCode);
      return { result, sourceWorkspaceId, vars };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().activeWorkspaceId !== sourceWorkspaceId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(sourceWorkspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(sourceWorkspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(sourceWorkspaceId) });
    },
  });
};
