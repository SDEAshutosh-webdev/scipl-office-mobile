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
import {
  useMarkAllNotificationsReadMutation,
  useNotificationActionMutation,
  useNotificationsQuery,
} from '../hooks/useNotifications';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { NotificationItem, TaskActionCode } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface NotificationInboxScreenProps {
  onBack: () => void;
  onSelectTask: (taskId: string) => void;
}

export const NotificationInboxScreen: React.FC<NotificationInboxScreenProps> = ({
  onBack,
  onSelectTask,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { emit } = useFeedbackStore();

  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'actionable'>('all');
  const [confirmAction, setConfirmAction] = useState<{
    notificationId: string;
    actionCode: TaskActionCode;
    title: string;
  } | null>(null);

  const { data: notifications = [], isLoading, refetch } = useNotificationsQuery(filterTab, {
    unreadOnly: filterTab === 'unread',
    actionableOnly: filterTab === 'actionable',
  });

  const markAllRead = useMarkAllNotificationsReadMutation();
  const markAllMutation = {
    isPending: markAllRead.isPending,
    mutate: () =>
      markAllRead.mutate(undefined, {
        onSuccess: () => {
          emit('comment.posted', { message: t('notifications.markedAllRead') });
        },
      }),
  };

  const notifAction = useNotificationActionMutation();
  const actionMutation = {
    isPending: notifAction.isPending,
    mutate: (variables: { id: string; actionCode: TaskActionCode }) =>
      notifAction.mutate(variables, {
        onSuccess: () => {
          setConfirmAction(null);
          emit('task.closed', {
            message: t('notifications.actionProcessed', { action: variables.actionCode }),
          });
        },
      }),
  };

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
            {item.allowedActions.map((action: TaskActionCode) => {
              const isPositive =
                action === 'approveReview' || action === 'passQA' || action === 'start';
              const label =
                action === 'approveReview'
                  ? 'Approve'
                  : action === 'rejectReview'
                  ? 'Reject'
                  : action === 'passQA'
                  ? 'Pass QA'
                  : action === 'failQA'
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
              ← {t('common.back')}
            </AppText>
          </Pressable>
          <Pressable onPress={() => markAllMutation.mutate()} hitSlop={8}>
            <AppText variant="captionMedium" tone="primary">
              {t('notifications.markAllRead')}
            </AppText>
          </Pressable>
        </View>
        <AppText variant="h1" weight="700">
          {t('notifications.title')}
        </AppText>
      </View>

      {/* Segmented Filter Tabs */}
      <SegmentedTabs
        tabs={[
          { key: 'all', label: t('common.all') },
          { key: 'unread', label: t('notifications.unread') },
          { key: 'actionable', label: t('notifications.actionable') },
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
              title={t('notifications.emptyTitle')}
              description={
                filterTab === 'unread'
                  ? t('notifications.emptyUnreadDesc')
                  : filterTab === 'actionable'
                  ? t('notifications.emptyActionableDesc')
                  : t('notifications.emptyInboxDesc')
              }
            />
          }
        />
      )}

      {/* Confirmation Dialog before high-risk action execution */}
      <ConfirmationDialog
        visible={!!confirmAction}
        title={t('notifications.confirmActionTitle', { action: confirmAction?.title || t('common.actions') })}
        message={t('notifications.confirmActionMsg', { action: confirmAction?.title || '' })}
        confirmLabel={actionMutation.isPending ? t('notifications.processing') : t('common.confirm')}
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
