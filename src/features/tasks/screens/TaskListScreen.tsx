import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, ScrollView, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { SearchBar } from '@/design-system/components/SearchBar';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { TaskCard } from '../components/TaskCard';
import {
  useInfiniteReviewQueueQuery,
  useInfiniteTasksQuery,
  useTaskSummaryQuery,
} from '../hooks/useTasks';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskItem, TaskPriority, TaskStatus } from '@/contracts/models';
import { TranslationKey, useTranslation } from '@/i18n';

export interface TaskListScreenProps {
  initialTab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
  initialStatus?: TaskStatus | 'open' | 'all';
  initialDivisionId?: string | null;
  initialPeriod?: string;
  onSelectTask: (taskId: string) => void;
  onNavigateAssign?: () => void;
}

export type TaskSortOption = 'due' | 'priority' | 'newest';
export type TaskGroupOption = 'none' | 'date' | 'division' | 'employee';

export interface TaskListOverview {
  total: number;
  open: number;
  closed: number;
  hold: number;
  reopened: number;
  dueToday: number;
  overdue: number;
  completionPercentage: number;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  Urgent: 0,
  High: 1,
  Normal: 2,
  Low: 3,
};

export function computeTaskOverview(tasks: readonly TaskItem[], nowMs = Date.now()): TaskListOverview {
  const total = tasks.length;
  const closed = tasks.filter((t) => t.status === 'Closed').length;
  const open = total - closed;
  const hold = tasks.filter((t) => t.status === 'Hold').length;
  const reopened = tasks.filter((t) => t.status === 'Reopened').length;

  const todayStr = new Date(nowMs).toISOString().split('T')[0];
  let dueToday = 0;
  let overdue = 0;
  for (const t of tasks) {
    if (t.status === 'Closed') continue;
    const dueMs = new Date(t.dueAtUtc).getTime();
    if (!Number.isNaN(dueMs)) {
      if (dueMs < nowMs) {
        overdue++;
      } else if (new Date(dueMs).toISOString().split('T')[0] === todayStr) {
        dueToday++;
      }
    }
  }

  return {
    total,
    open,
    closed,
    hold,
    reopened,
    dueToday,
    overdue,
    completionPercentage: total > 0 ? Math.round((closed / total) * 100) : 0,
  };
}

export function sortTasks(tasks: readonly TaskItem[], sortBy: TaskSortOption): TaskItem[] {
  const copy = [...tasks];
  copy.sort((a, b) => {
    if (sortBy === 'priority') {
      return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
    }
    if (sortBy === 'newest') {
      return new Date(b.assignedAtUtc).getTime() - new Date(a.assignedAtUtc).getTime();
    }
    return new Date(a.dueAtUtc).getTime() - new Date(b.dueAtUtc).getTime();
  });
  return copy;
}

export type TaskListRow =
  | { type: 'header'; id: string; title: string; count: number }
  | { type: 'task'; id: string; task: TaskItem };

export function groupTasksToRows(
  tasks: readonly TaskItem[],
  groupBy: TaskGroupOption
): TaskListRow[] {
  if (groupBy === 'none') {
    return tasks.map((task) => ({ type: 'task', id: task.id, task }));
  }

  const groups = new Map<string, TaskItem[]>();
  for (const task of tasks) {
    let key = 'Other';
    if (groupBy === 'date') {
      key = task.dueAtUtc ? task.dueAtUtc.split('T')[0] : 'No due date';
    } else if (groupBy === 'division') {
      key = task.divisionName || 'Unassigned Division';
    } else if (groupBy === 'employee') {
      key = task.assignedTo.name || 'Unassigned';
    }
    const bucket = groups.get(key) ?? [];
    bucket.push(task);
    groups.set(key, bucket);
  }

  const rows: TaskListRow[] = [];
  groups.forEach((items, title) => {
    rows.push({ type: 'header', id: `grp_${title}`, title, count: items.length });
    for (const task of items) {
      rows.push({ type: 'task', id: task.id, task });
    }
  });
  return rows;
}

const STATUS_FILTERS: { key: string; labelKey: TranslationKey }[] = [
  { key: 'all', labelKey: 'tasks.statusAll' },
  { key: 'open', labelKey: 'tasks.statusOpen' },
  { key: 'InProgress', labelKey: 'tasks.statusInProgress' },
  { key: 'InReview', labelKey: 'tasks.statusInReview' },
  { key: 'QA', labelKey: 'tasks.statusQa' },
  { key: 'Closed', labelKey: 'tasks.statusClosed' },
  { key: 'Hold', labelKey: 'tasks.statusHold' },
  { key: 'Reopened', labelKey: 'tasks.statusReopened' },
];

const SORT_LABEL_KEYS: Record<TaskSortOption, TranslationKey> = {
  due: 'tasks.sortDue',
  priority: 'tasks.sortPriority',
  newest: 'tasks.sortNewest',
};

const GROUP_LABEL_KEYS: Record<TaskGroupOption, TranslationKey> = {
  none: 'tasks.groupNone',
  date: 'tasks.groupDate',
  division: 'tasks.groupDivision',
  employee: 'tasks.groupEmployee',
};

export const TaskListScreen: React.FC<TaskListScreenProps> = ({
  initialTab = 'all',
  initialStatus,
  initialDivisionId,
  initialPeriod,
  onSelectTask,
  onNavigateAssign,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const userId = useSessionStore((s) => s.user?.userId);
  const canSee = useSessionStore((s) => s.canSee);
  const canReviewQueue =
    canSee('tasks.review') ||
    canSee('tasks.qa') ||
    canSee('tasks.qc') ||
    canSee('tasks.approve') ||
    canSee('tasks.verify');
  const [activeTab, setActiveTab] = useState<'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue'>(initialTab);
  const [activeStatus, setActiveStatus] = useState<string>(initialStatus || 'all');
  const [divisionId, setDivisionId] = useState<string | null>(initialDivisionId ?? null);
  const [period, setPeriod] = useState<string | undefined>(initialPeriod);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<TaskSortOption>('due');
  const [groupBy, setGroupBy] = useState<TaskGroupOption>('none');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setActiveStatus(initialStatus || 'all');
  }, [initialStatus]);

  useEffect(() => {
    setDivisionId(initialDivisionId ?? null);
  }, [initialDivisionId]);

  useEffect(() => {
    setPeriod(initialPeriod);
  }, [initialPeriod]);

  const { data: homeData } = useDashboardHomeQuery('today', null);
  const authorisedDivisions = homeData?.divisions ?? [];

  const statusFilter =
    activeStatus === 'all' || activeStatus === 'open' ? undefined : activeStatus;

  const taskQueryFilters = useMemo(
    () => ({
      query: searchQuery || undefined,
      status: statusFilter,
      divisionId: divisionId || undefined,
      period,
      assignedById: activeTab === 'assignedByMe' ? userId : undefined,
      assignedToId: activeTab === 'assignedToMe' ? userId : undefined,
    }),
    [activeTab, divisionId, period, searchQuery, statusFilter, userId]
  );

  const {
    data: summaryData,
    isLoading: isSummaryLoading,
    isError: isSummaryError,
  } = useTaskSummaryQuery(taskQueryFilters);

  const standardQuery = useInfiniteTasksQuery(taskQueryFilters);
  const reviewQueueQuery = useInfiniteReviewQueueQuery(
    {
      query: searchQuery || undefined,
      divisionId: divisionId || undefined,
    },
    20,
    activeTab === 'reviewQueue' && canReviewQueue
  );

  const isReviewQueueActive = activeTab === 'reviewQueue' && canReviewQueue;
  const activeQuery = isReviewQueueActive ? reviewQueueQuery : standardQuery;
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = activeQuery;

  const tasks: TaskItem[] = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data]
  );

  const filteredTasks = useMemo(() => {
    const base =
      !isReviewQueueActive && activeStatus === 'open'
        ? tasks.filter((t) => t.status !== 'Closed' && t.status !== 'Cancelled')
        : tasks;
    return sortTasks(base, sortBy);
  }, [activeStatus, isReviewQueueActive, sortBy, tasks]);

  const rows = useMemo(() => groupTasksToRows(filteredTasks, groupBy), [filteredTasks, groupBy]);

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <AppText variant="h1" weight="700">
              {t('tasks.title')}
            </AppText>
            {onNavigateAssign && (
              <AppButton
                label={`+ ${t('tasks.assignTask')}`}
                size="sm"
                onPress={onNavigateAssign}
              />
            )}
          </View>

          {/* Authoritative Task Summary (GET /tasks/summary — never displays misleading zeros when unavailable) */}
          <View
            style={[
              styles.overviewCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            {isSummaryLoading && !summaryData ? (
              <AppText variant="caption" tone="muted">
                {t('tasks.loadingSummary')}
              </AppText>
            ) : isSummaryError || !summaryData ? (
              <AppText variant="caption" color={theme.warning} weight="600">
                {t('tasks.summaryUnavailable')}
              </AppText>
            ) : (
              <>
                <View style={styles.overviewTop}>
                  <AppText variant="captionMedium" weight="700">
                    {t('tasks.summaryMetrics', {
                      total: summaryData.total,
                      open: summaryData.open,
                      closed: summaryData.closed,
                      hold: summaryData.hold,
                      reopened: summaryData.reopened,
                    })}
                  </AppText>
                  <AppText variant="captionMedium" color={theme.accent} weight="800">
                    {summaryData.completionPercentage}%
                  </AppText>
                </View>
                <ProgressBar progress={summaryData.completionPercentage} height={4} color={theme.accent} />
                <View style={styles.dueBadgeRow}>
                  <AppText variant="caption" color={summaryData.dueToday > 0 ? theme.warning : theme.textMuted} weight="600">
                    {t('tasks.dueTodayCount', { count: summaryData.dueToday })}
                  </AppText>
                  <AppText variant="caption" color={summaryData.overdue > 0 ? theme.danger : theme.textMuted} weight="700">
                    {t('tasks.overdueCount', { count: summaryData.overdue })}
                  </AppText>
                </View>
              </>
            )}
          </View>

          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('tasks.searchPlaceholder')}
          />
        </View>
      }
      filterBar={
        <View style={styles.filterBarContainer}>
          <SegmentedTabs
            tabs={[
              { key: 'all', label: t('home.allDivisions'), count: tasks.length },
              { key: 'assignedByMe', label: t('tasks.assignedByMe') },
              { key: 'assignedToMe', label: t('tasks.assignedToMe') },
              ...(canReviewQueue ? [{ key: 'reviewQueue', label: t('tasks.reviewQueue') }] : []),
            ]}
            activeKey={activeTab}
            onChange={(k) =>
              setActiveTab(k as 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue')
            }
          />

          {authorisedDivisions.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.statusChipsContainer}
            >
              <Pressable
                onPress={() => setDivisionId(null)}
                style={[
                  styles.statusChip,
                  {
                    backgroundColor: !divisionId ? theme.accent : theme.surface,
                    borderColor: !divisionId ? theme.accent : theme.border,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  weight={!divisionId ? '700' : '500'}
                  style={{ color: !divisionId ? '#FFFFFF' : theme.textSecondary }}
                >
                  {t('tasks.allAuthorised')}
                </AppText>
              </Pressable>
              {authorisedDivisions.map((div) => {
                const selected = divisionId === div.id;
                return (
                  <Pressable
                    key={div.id}
                    onPress={() => setDivisionId(div.id)}
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor: selected ? theme.accent : theme.surface,
                        borderColor: selected ? theme.accent : theme.border,
                        borderRadius: radius.full,
                      },
                    ]}
                  >
                    <AppText
                      variant="caption"
                      weight={selected ? '700' : '500'}
                      style={{ color: selected ? '#FFFFFF' : theme.textSecondary }}
                    >
                      {div.code || div.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.statusChipsContainer}
          >
            {STATUS_FILTERS.map((f) => {
              const isSelected = activeStatus === f.key;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setActiveStatus(f.key)}
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: isSelected ? theme.primary : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight={isSelected ? '700' : '500'}
                    style={{ color: isSelected ? '#FFFFFF' : theme.textSecondary }}
                  >
                    {t(f.labelKey)}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.statusChipsContainer}
          >
            {(['due', 'priority', 'newest'] as TaskSortOption[]).map((opt) => {
              const active = sortBy === opt;
              return (
                <Pressable
                  key={`sort_${opt}`}
                  onPress={() => setSortBy(opt)}
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: active ? theme.accentLight : theme.surface,
                      borderColor: active ? theme.accent : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText variant="caption" color={active ? theme.accentDark : theme.textSecondary} weight="600">
                    {t('tasks.sortLabel', { value: t(SORT_LABEL_KEYS[opt]) })}
                  </AppText>
                </Pressable>
              );
            })}
            {(['none', 'date', 'division', 'employee'] as TaskGroupOption[]).map((grp) => {
              const active = groupBy === grp;
              return (
                <Pressable
                  key={`grp_${grp}`}
                  onPress={() => setGroupBy(grp)}
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: active ? theme.accentLight : theme.surface,
                      borderColor: active ? theme.accent : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText variant="caption" color={active ? theme.accentDark : theme.textSecondary} weight="600">
                    {t('tasks.groupLabel', { value: t(GROUP_LABEL_KEYS[grp]) })}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      }
    >
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) =>
          item.type === 'header' ? (
            <View style={styles.groupHeader}>
              <AppText variant="captionMedium" color={theme.accent} weight="700">
                {item.title} ({item.count})
              </AppText>
            </View>
          ) : (
            <TaskCard task={item.task} onPress={() => onSelectTask(item.task.id)} />
          )
        }
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={isLoading}
        onRefresh={refetch}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isError ? (
            <ErrorState
              title={t('tasks.unableToLoad')}
              error={error}
              onRetry={refetch}
            />
          ) : !isLoading ? (
            <EmptyState
              title={t('tasks.noTasksTitle')}
              description={t('tasks.noTasksDesc')}
              actionLabel={onNavigateAssign ? t('tasks.assignTask') : undefined}
              onAction={onNavigateAssign}
            />
          ) : undefined
        }
      />
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overviewCard: {
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  overviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dueBadgeRow: {
    flexDirection: 'row',
    gap: 14,
  },
  filterBarContainer: {
    gap: 8,
    paddingBottom: 8,
  },
  statusChipsContainer: {
    paddingHorizontal: 16,
    gap: 6,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  groupHeader: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 96,
  },
});
