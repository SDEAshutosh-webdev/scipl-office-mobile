import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { NotificationItem, TaskActionCode } from '@/contracts/models';

export interface NotificationInboxScreenProps {
  onBack: () => void;
  onSelectTask: (taskId: string) => void;
}

export const NotificationInboxScreen: React.FC<NotificationInboxScreenProps> = ({
  onBack,
  onSelectTask,
}) => {
  const { theme, radius } = useAppTheme();
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useSessionStore();
  const { emit } = useFeedbackStore();

  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'actionable'>('all');
  const [confirmAction, setConfirmAction] = useState<{
    notificationId: string;
    actionCode: TaskActionCode;
    title: string;
  } | null>(null);

  const { data: notifications = [], isLoading, refetch } = useQuery<NotificationItem[]>({
    queryKey: queryKeys.notificationList(activeWorkspaceId, { tab: filterTab }),
    queryFn: () =>
      apiClient.get<NotificationItem[]>('/notifications', {
        params: {
          unreadOnly: filterTab === 'unread',
          actionableOnly: filterTab === 'actionable',
        },
      }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.post('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.notifications(activeWorkspaceId),
      });
      emit('comment.posted', { message: 'All notifications marked as read' });
    },
  });

  const actionMutation = useMutation({
    mutationFn: (variables: { id: string; actionCode: TaskActionCode }) =>
      apiClient.post(`/notifications/${variables.id}/action`, {
        actionCode: variables.actionCode,
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.notifications(activeWorkspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks(activeWorkspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.home(activeWorkspaceId),
      });
      setConfirmAction(null);
      emit('task.closed', {
        message: `Action '${vars.actionCode}' processed successfully.`,
      });
    },
  });

  const filteredList = notifications.filter((item) => {
    if (filterTab === 'unread') return !item.isRead;
    if (filterTab === 'actionable') return item.actionable;
    return true;
  });

  const renderNotificationCard = ({ item }: { item: NotificationItem }) => {
    const isUnread = !item.isRead;

    return (
      <Pressable
        onPress={() => {
          if (item.entityType === 'Task') {
            onSelectTask(item.entityId);
          }
        }}
        style={[
          styles.card,
          {
            backgroundColor: isUnread ? theme.surfaceElevated : theme.surface,
            borderColor: isUnread ? theme.primary : theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.badgeRow}>
            {isUnread && <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} />}
            <Badge
              label={item.type.replace(/([A-Z])/g, ' $1').trim()}
              tone={item.actionable ? 'warning' : 'default'}
            />
          </View>
          <AppText variant="caption" tone="muted">
            {new Date(item.createdAtUtc).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </AppText>
        </View>

        <AppText variant="bodyMedium" weight="600" style={styles.cardTitle}>
          {item.title}
        </AppText>

        <AppText variant="caption" tone="muted" style={styles.cardBody}>
          {item.body}
        </AppText>

        {/* Actionable buttons */}
        {item.actionable && item.allowedActions && item.allowedActions.length > 0 && (
          <View style={styles.actionRow}>
            {item.allowedActions.map((action) => {
              const isPositive =
                action === 'approveReview' || action === 'qaPass' || action === 'start';
              const label =
                action === 'approveReview'
                  ? 'Approve'
                  : action === 'rejectReview'
                  ? 'Reject'
                  : action === 'qaPass'
                  ? 'Pass QA'
                  : action === 'qaFail'
                  ? 'Fail QA'
                  : action;

              return (
                <AppButton
                  key={action}
                  label={label}
                  variant={isPositive ? 'primary' : 'danger'}
                  size="sm"
                  onPress={() =>
                    setConfirmAction({
                      notificationId: item.id,
                      actionCode: action,
                      title: label,
                    })
                  }
                  style={styles.actionBtn}
                />
              );
            })}
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable onPress={onBack} hitSlop={8}>
            <AppText variant="body" tone="primary" weight="600">
              ← Back
            </AppText>
          </Pressable>
          <Pressable onPress={() => markAllMutation.mutate()} hitSlop={8}>
            <AppText variant="captionMedium" tone="primary">
              Mark all read
            </AppText>
          </Pressable>
        </View>
        <AppText variant="h1" weight="700">
          Notifications
        </AppText>
      </View>

      {/* Segmented Filter Tabs */}
      <SegmentedTabs
        tabs={[
          { key: 'all', label: 'All' },
          { key: 'unread', label: 'Unread' },
          { key: 'actionable', label: 'Actionable' },
        ]}
        activeKey={filterTab}
        onChange={(tab) => setFilterTab(tab as any)}
      />

      {/* Notification List */}
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <Skeleton height={80} style={styles.skeleton} />
          <Skeleton height={80} style={styles.skeleton} />
          <Skeleton height={80} style={styles.skeleton} />
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => item.id}
          renderItem={renderNotificationCard}
          contentContainerStyle={styles.listContent}
          refreshing={isLoading}
          onRefresh={refetch}
          ListEmptyComponent={
            <EmptyState
              title="No notifications"
              description={
                filterTab === 'unread'
                  ? 'You are all caught up! No unread notifications.'
                  : filterTab === 'actionable'
                  ? 'No actionable approvals pending.'
                  : 'Your notification inbox is empty.'
              }
            />
          }
        />
      )}

      {/* Confirmation Dialog before high-risk action execution */}
      <ConfirmationDialog
        visible={!!confirmAction}
        title={`Confirm ${confirmAction?.title || 'Action'}`}
        message={`Are you sure you want to execute '${confirmAction?.title}' on this task? This action will be recorded in the audit trail.`}
        confirmLabel={actionMutation.isPending ? 'Processing...' : 'Confirm'}
        onConfirm={() => {
          if (confirmAction) {
            actionMutation.mutate({
              id: confirmAction.notificationId,
              actionCode: confirmAction.actionCode,
            });
          }
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 16,
  },
  header: {
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cardTitle: {
    marginTop: 2,
  },
  cardBody: {
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E8E6DF',
  },
  actionBtn: {
    flex: 1,
  },
  loadingContainer: {
    padding: 16,
    gap: 12,
  },
  skeleton: {
    borderRadius: 8,
  },
});
