import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { NotificationItem } from '@/contracts/models';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { Skeleton } from '@/design-system/components/Skeleton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useTranslation } from '@/i18n';
import { useDockScrollHandler } from '@/navigation/dockVisibility';
import { useMarkNotificationsReadMutation, useNotificationInboxQuery } from '../hooks/useNotifications';

export interface NotificationInboxScreenProps {
  onBack: () => void;
  onSelectTask: (taskId: string) => void;
}

type InboxTab = 'all' | 'unread';

export const NotificationInboxScreen: React.FC<NotificationInboxScreenProps> = ({
  onBack,
  onSelectTask,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, locale, language } = useTranslation();
  const { emit } = useFeedbackStore();
  const dockScrollProps = useDockScrollHandler();
  const [tab, setTab] = useState<InboxTab>('all');

  const { data, isLoading, isError, error, isRefetching, refetch } = useNotificationInboxQuery(
    tab === 'unread'
  );
  const markRead = useMarkNotificationsReadMutation();

  const onMutationError = (err: unknown) =>
    emit('error', { message: getLocalizedErrorMessage(err, language) });

  const handleOpen = (item: NotificationItem) => {
    if (!item.isRead) markRead.mutate(item.id, { onError: onMutationError });
    if (item.workItemId) onSelectTask(item.workItemId);
  };

  const handleMarkAll = () =>
    markRead.mutate(undefined, {
      onSuccess: () => emit('comment.posted', { message: t('notifications.markedAllRead') }),
      onError: onMutationError,
    });

  const formatTime = (iso: string) => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleString(locale, {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  };

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <Pressable
      testID={`notification-${item.id}`}
      onPress={() => handleOpen(item)}
      accessibilityRole="button"
      accessibilityLabel={item.isRead ? item.title : `${t('notifications.unread')}: ${item.title}`}
      style={[
        styles.card,
        {
          backgroundColor: item.isRead ? theme.surface : theme.surfaceElevated,
          borderColor: item.isRead ? theme.border : theme.primary,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        {item.isRead ? null : (
          <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} />
        )}
        <AppText variant="bodyMedium" weight="600" style={styles.cardTitle}>
          {item.title}
        </AppText>
        <AppText variant="caption" tone="muted">
          {formatTime(item.createdAt)}
        </AppText>
      </View>
      {item.body ? (
        <AppText variant="caption" tone="muted">
          {item.body}
        </AppText>
      ) : null}
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
            <AppText variant="body" tone="primary" weight="600">
              ← {t('common.back')}
            </AppText>
          </Pressable>
          {data && data.unreadCount > 0 ? (
            <Pressable
              testID="notifications-mark-all"
              onPress={handleMarkAll}
              disabled={markRead.isPending}
              hitSlop={8}
              accessibilityRole="button"
            >
              <AppText variant="captionMedium" tone="primary">
                {t('notifications.markAllRead')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <AppText variant="h1" weight="700">
          {t('notifications.title')}
        </AppText>
      </View>

      <SegmentedTabs
        tabs={[
          { key: 'all', label: t('common.all') },
          { key: 'unread', label: t('notifications.unread') },
        ]}
        activeKey={tab}
        onChange={(key) => setTab(key as InboxTab)}
      />

      {isLoading ? (
        <View style={styles.listContent}>
          <Skeleton height={80} />
          <Skeleton height={80} />
          <Skeleton height={80} />
        </View>
      ) : isError && !data ? (
        <ErrorState title={t('notifications.unableToLoad')} error={error} onRetry={refetch} />
      ) : (
        <FlatList
          data={data?.items ?? []}
          {...dockScrollProps}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshing={isRefetching}
          onRefresh={refetch}
          ListEmptyComponent={
            <EmptyState
              title={t('notifications.emptyTitle')}
              description={
                tab === 'unread'
                  ? t('notifications.emptyUnreadDesc')
                  : t('notifications.emptyInboxDesc')
              }
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 16 },
  header: { paddingHorizontal: 16, marginBottom: 12, gap: 8 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listContent: { padding: 16, gap: 12 },
  card: { padding: 14, borderWidth: 1, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
});
