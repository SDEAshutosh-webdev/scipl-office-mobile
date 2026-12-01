import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { TaskActionCode } from '@/contracts/models';
import {
  NotificationFilterParams,
  notificationRepository,
} from '../repositories/notification.repository';

export const useNotificationsQuery = (
  tab: 'all' | 'unread' | 'actionable',
  params?: NotificationFilterParams
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: queryKeys.notificationList(organisationId, { tab }, accountId, permissionGeneration),
    queryFn: () => notificationRepository.getNotifications(params),
  });
};

export const useMarkAllNotificationsReadMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const state = useSessionStore.getState();
      const sourceOrgId = state.organisationId;
      const sourceAccountId = state.accountId;
      const sourceSessionGen = sessionService.getSessionGeneration();
      const sourcePermGen = state.permissionGeneration;
      const result = await notificationRepository.markAllAsRead();
      return { result, sourceOrgId, sourceAccountId, sourceSessionGen, sourcePermGen };
    },
    onSuccess: ({ sourceOrgId, sourceAccountId, sourceSessionGen, sourcePermGen }) => {
      const current = useSessionStore.getState();
      if (
        current.organisationId !== sourceOrgId ||
        current.accountId !== sourceAccountId ||
        sessionService.getSessionGeneration() !== sourceSessionGen ||
        current.permissionGeneration !== sourcePermGen
      ) {
        return;
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(sourceOrgId) });
    },
  });
};

export const useNotificationActionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { id: string; actionCode: TaskActionCode }) => {
      const sourceWorkspaceId = useSessionStore.getState().organisationId;
      const result = await notificationRepository.executeAction(vars.id, vars.actionCode);
      return { result, sourceWorkspaceId, vars };
    },
    onSuccess: ({ sourceWorkspaceId }) => {
      if (useSessionStore.getState().organisationId !== sourceWorkspaceId) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications(sourceWorkspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(sourceWorkspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(sourceWorkspaceId) });
    },
  });
};
