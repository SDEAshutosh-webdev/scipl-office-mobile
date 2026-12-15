import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FilterTriggerBar } from '@/design-system/components/FilterTriggerBar';
import { FilterBottomSheet, type FilterGroup } from '@/design-system/components/FilterBottomSheet';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { tabularNums } from '@/design-system/tokens/typography';
import { TaskCard } from '../components/TaskCard';
import {
  useInfiniteReviewQueueQuery,
  useInfiniteTasksQuery,
  useTaskSummaryQuery,
} from '../hooks/useTasks';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskItem, TaskStatus } from '@/contracts/models';
import { useTranslation } from '@/i18n';
import {
  GROUP_LABEL_KEYS,
  SORT_LABEL_KEYS,
  STATUS_FILTER_OPTIONS,
  computeTaskOverview,
  groupTasksToRows,
  sortTasks,
  type TaskGroupOption,
  type TaskListRow,
  type TaskSortOption,
} from '../hooks/taskListUtils';

export {
  computeTaskOverview,
  groupTasksToRows,
  sortTasks,
  type TaskGroupOption,
  type TaskListRow,
  type TaskSortOption,
};

export interface TaskListScreenProps {
  initialTab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
  initialStatus?: TaskStatus | 'open' | 'all';
  initialDivisionId?: string | null;
  initialPeriod?: string;
  onSelectTask: (taskId: string) => void;
  onNavigateAssign?: () => void;
}

export const TaskListScreen: React.FC<TaskListScreenProps> = ({
  initialTab = 'all',
  initialStatus,
  initialDivisionId,
  initialPeriod,
  onSelectTask,
  onNavigateAssign,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const listRef = useRef<FlatList<TaskListRow>>(null);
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
  const [filterVisible, setFilterVisible] = useState(false);

  useEffect(() => { setActiveTab(initialTab); }, [initialTab]);
  useEffect(() => { setActiveStatus(initialStatus || 'all'); }, [initialStatus]);
  useEffect(() => { setDivisionId(initialDivisionId ?? null); }, [initialDivisionId]);
  useEffect(() => { setPeriod(initialPeriod); }, [initialPeriod]);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeTab, activeStatus, divisionId, searchQuery]);

  const { data: homeData, isLoading: isDivisionsLoading, isError: isDivisionsError, refetch: refetchDivisions } =
    useDashboardHomeQuery('today', null);
  const authorisedDivisions = useMemo(
    () => homeData?.divisions ?? [],
    [homeData?.divisions]
  );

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

  const { data: summaryData } = useTaskSummaryQuery(taskQueryFilters);
  const standardQuery = useInfiniteTasksQuery(taskQueryFilters);
  const reviewQueueQuery = useInfiniteReviewQueueQuery(
    { query: searchQuery || undefined, divisionId: divisionId || undefined },
    20,
    activeTab === 'reviewQueue' && canReviewQueue
  );

  const isReviewQueueActive = activeTab === 'reviewQueue' && canReviewQueue;
  const activeQuery = isReviewQueueActive ? reviewQueueQuery : standardQuery;
  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = activeQuery;

  const tasks: TaskItem[] = useMemo(() => {
    const seen = new Set<string>();
    const out: TaskItem[] = [];
    for (const page of data?.pages ?? []) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
        }
      }
    }
    return out;
  }, [data?.pages]);

  const filteredTasks = useMemo(() => {
    const base =
      !isReviewQueueActive && activeStatus === 'open'
        ? tasks.filter((item) => item.status !== 'Closed' && item.status !== 'Cancelled')
        : tasks;
    return sortTasks(base, sortBy);
  }, [activeStatus, isReviewQueueActive, sortBy, tasks]);

  const rows = useMemo(() => groupTasksToRows(filteredTasks, groupBy), [filteredTasks, groupBy]);
  const overview = useMemo(() => computeTaskOverview(filteredTasks), [filteredTasks]);
  const summaryPct =
    summaryData?.completionPercentage ??
    (filteredTasks.length > 0 ? overview.completionPercentage : null);

  const activeFilterCount =
    (activeStatus !== 'all' ? 1 : 0) +
    (divisionId ? 1 : 0) +
    (sortBy !== 'due' ? 1 : 0) +
    (groupBy !== 'none' ? 1 : 0);

  const filterGroups: FilterGroup[] = useMemo(
    () => [
      {
        id: 'status',
        label: t('tasks.statusLabel'),
        options: STATUS_FILTER_OPTIONS.map((f) => ({ key: f.key, label: t(f.labelKey) })),
      },
      {
        id: 'divisionId',
        label: t('tasks.divisionLabel'),
        isLoading: isDivisionsLoading,
        error: isDivisionsError ? t('tasks.unableToLoad') : null,
        onRetry: () => void refetchDivisions(),
        options: [
          { key: 'all', label: t('tasks.allAuthorised') },
          ...authorisedDivisions.map((d) => ({ key: d.id, label: d.name || d.code })),
        ],
      },
      {
        id: 'sortBy',
        label: t('tasks.sortMenuLabel'),
        hint: t('tasks.clientSideSortHint'),
        options: (['due', 'priority', 'newest'] as TaskSortOption[]).map((opt) => ({
          key: opt,
          label: t(SORT_LABEL_KEYS[opt]),
        })),
      },
      {
        id: 'groupBy',
        label: t('tasks.groupMenuLabel'),
        options: (['none', 'date', 'division', 'employee'] as TaskGroupOption[]).map((grp) => ({
          key: grp,
          label: t(GROUP_LABEL_KEYS[grp]),
        })),
      },
    ],
    [authorisedDivisions, isDivisionsError, isDivisionsLoading, refetchDivisions, t]
  );

  const appliedSummary = useMemo(() => {
    const parts: string[] = [];
    if (activeStatus !== 'all') {
      const opt = STATUS_FILTER_OPTIONS.find((s) => s.key === activeStatus);
      if (opt) parts.push(t(opt.labelKey));
    }
    if (divisionId) {
      const div = authorisedDivisions.find((d) => d.id === divisionId);
      if (div) parts.push(div.code || div.name);
    }
    if (sortBy !== 'due') parts.push(t(SORT_LABEL_KEYS[sortBy]));
    if (groupBy !== 'none') parts.push(t(GROUP_LABEL_KEYS[groupBy]));
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [activeStatus, authorisedDivisions, divisionId, groupBy, sortBy, t]);

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.titleBlock}>
              <AppText variant="h2" weight="500">
                {t('tasks.title')}
              </AppText>
              <AppText variant="caption" tone="secondary" style={tabularNums}>
                {summaryData
                  ? `${summaryData.open} ${t('kpi.open')} · ${summaryData.closed} ${t('kpi.closed')} · ${summaryPct !== null ? `${summaryPct}%` : '—'}`
                  : filteredTasks.length > 0
                    ? `${overview.open} ${t('kpi.open')} · ${overview.closed} ${t('kpi.closed')} · ${summaryPct !== null ? `${summaryPct}%` : '—'}`
                    : '—'}
              </AppText>
            </View>
            {onNavigateAssign ? (
              <AppButton label={t('tasks.assignTask')} size="sm" onPress={onNavigateAssign} />
            ) : null}
          </View>

          <FilterTriggerBar
            searchValue={searchQuery}
            onChangeSearch={setSearchQuery}
            searchPlaceholder={t('tasks.searchPlaceholder')}
            activeFilterCount={activeFilterCount}
            onPressFilter={() => setFilterVisible(true)}
            appliedSummary={appliedSummary}
            onResetFilters={() => {
              setActiveStatus('all');
              setDivisionId(null);
              setSortBy('due');
              setGroupBy('none');
            }}
          />
        </View>
      }
      filterBar={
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
      }
    >
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) =>
          item.type === 'header' ? (
            <View style={styles.groupHeader}>
              <AppText variant="captionMedium" color={theme.primary} weight="600">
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
        refreshing={isFetching && !isFetchingNextPage}
        onRefresh={() => void refetch()}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
            void fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          <ListFooterStatus
            isFetchingNextPage={isFetchingNextPage}
            hasNextPage={Boolean(hasNextPage)}
            isFetchNextPageError={isFetchNextPageError}
            onRetryNextPage={() => void fetchNextPage()}
            itemCount={tasks.length}
          />
        }
        ListEmptyComponent={
          isError && tasks.length === 0 ? (
            <ErrorState title={t('tasks.unableToLoad')} error={error} onRetry={refetch} />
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

      <FilterBottomSheet
        visible={filterVisible}
        groups={filterGroups}
        appliedValues={{
          status: activeStatus,
          divisionId: divisionId ?? 'all',
          sortBy,
          groupBy,
        }}
        defaultValues={{
          status: 'all',
          divisionId: 'all',
          sortBy: 'due',
          groupBy: 'none',
        }}
        onApply={(vals) => {
          setActiveStatus(vals.status || 'all');
          setDivisionId(vals.divisionId && vals.divisionId !== 'all' ? vals.divisionId : null);
          setSortBy((vals.sortBy as TaskSortOption) || 'due');
          setGroupBy((vals.groupBy as TaskGroupOption) || 'none');
        }}
        onClose={() => setFilterVisible(false)}
      />
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 8, gap: 12 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  titleBlock: { flex: 1, gap: 2 },
  groupHeader: { paddingVertical: 8, paddingHorizontal: 4 },
  listContent: { paddingTop: 8, paddingBottom: 96, gap: 8 },
});
