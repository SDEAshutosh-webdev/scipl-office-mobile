import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FilterTriggerBar } from '@/design-system/components/FilterTriggerBar';
import { FilterChips } from '@/design-system/components/FilterChips';
import { FilterBottomSheet, type FilterGroup } from '@/design-system/components/FilterBottomSheet';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { TaskCard } from '../components/TaskCard';
import { TaskQuickActionSheets } from '../components/TaskQuickActionSheets';
import { useTaskQuickActionsController } from '../hooks/useTaskQuickActionsController';
import { useInfiniteWorkItemsQuery, useWorkItemCatalogsQuery } from '../hooks/useWorkItems';
import { useCanCreateTask, useTaskRbacGuard } from '../hooks/useTaskRbacGuard';
import { useInfiniteProjectsQuery } from '@/features/projects/hooks/useProjects';
import { useInfiniteTeamsQuery } from '@/features/teams/hooks/useTeams';
import { useSessionStore } from '@/engines/session/session.service';
import { useDockScrollHandler } from '@/navigation/dockVisibility';
import { TaskItem, TaskStatus } from '@/contracts/models';
import { mapWorkItemListToTaskItem } from '@/contracts/workItems';
import { toStatusCodeFilter } from '@/contracts/workItemMappers';
import { useTranslation } from '@/i18n';
import {
  GROUP_LABEL_KEYS,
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
  initialProjectId?: number;
  initialTeamId?: number;
  initialPeriod?: string;
  onSelectTask: (taskId: string) => void;
  onNavigateAssign?: () => void;
}

const SERVER_SORT_MAP = null;

export const TaskListScreen: React.FC<TaskListScreenProps> = ({
  initialTab,
  initialStatus,
  initialDivisionId,
  initialProjectId,
  initialTeamId,
  initialPeriod,
  onSelectTask,
  onNavigateAssign,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const listRef = useRef<FlatList<TaskListRow>>(null);
  const dockScrollProps = useDockScrollHandler();
  const accountId = useSessionStore((s) => s.accountId);
  const numericUserId = Number.isFinite(Number(accountId)) && Number(accountId) > 0 ? Number(accountId) : undefined;
  const hasManualTabRef = useRef(false);

  const [activeTab, setActiveTab] = useState<'all' | 'leadTasks' | 'assignedToMe' | 'teamWork' | 'qaQueue' | 'reviewQueue'>(
    initialTab === 'assignedByMe' ? 'leadTasks' : initialTab ?? (numericUserId ? 'assignedToMe' : 'all')
  );
  const [statusId, setStatusId] = useState<string>('all');
  const [statusCode, setStatusCode] = useState<string | undefined>(
    toStatusCodeFilter(initialStatus)
  );
  const [priorityId, setPriorityId] = useState<string>('all');
  const [itemTypeId, setItemTypeId] = useState<string>('all');
  const [projectId, setProjectId] = useState<string>(initialProjectId ? String(initialProjectId) : 'all');
  const [teamId, setTeamId] = useState<string>(initialTeamId ? String(initialTeamId) : 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [groupBy, setGroupBy] = useState<TaskGroupOption>('none');
  const [filterVisible, setFilterVisible] = useState(false);
  const [statusOverflowVisible, setStatusOverflowVisible] = useState(false);

  const selectedTeamNumeric = teamId !== 'all' ? Number(teamId) : undefined;
  const { capabilities, effective } = useTaskRbacGuard('BACKLOG', selectedTeamNumeric);
  const { capabilities: boardCaps } = useTaskRbacGuard('BOARD', selectedTeamNumeric);
  const { capabilities: qaCaps } = useTaskRbacGuard('QA_GATE', selectedTeamNumeric);
  const mayCreateTask = useCanCreateTask();
  const isManagerOrLead = Boolean(
    effective?.isGlobalAdminOrManager || boardCaps.canAssign || capabilities.canAssign
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab === 'assignedByMe' ? 'leadTasks' : initialTab);
    } else if (!hasManualTabRef.current) {
      setActiveTab(isManagerOrLead || !numericUserId ? 'all' : 'assignedToMe');
    }
  }, [initialTab, isManagerOrLead, numericUserId]);
  useEffect(() => {
    if (initialProjectId) setProjectId(String(initialProjectId));
  }, [initialProjectId]);
  useEffect(() => {
    if (initialTeamId) setTeamId(String(initialTeamId));
  }, [initialTeamId]);
  useEffect(() => {
    setStatusCode(toStatusCodeFilter(initialStatus));
  }, [initialStatus]);

  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeTab, statusId, statusCode, priorityId, itemTypeId, projectId, teamId, searchQuery]);

  const { data: catalogs } = useWorkItemCatalogsQuery();
  const projectsQuery = useInfiniteProjectsQuery({ pageSize: 50 });
  const teamsQuery = useInfiniteTeamsQuery({ pageSize: 50 });

  const projectOptions = useMemo(
    () => projectsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [projectsQuery.data?.pages]
  );
  const teamOptions = useMemo(
    () => teamsQuery.data?.pages.flatMap((p) => p.items) ?? [],
    [teamsQuery.data?.pages]
  );

  void SERVER_SORT_MAP;
  const isReviewQueueUnavailable = activeTab === 'reviewQueue';
  const isTeamSelectionRequired = activeTab === 'teamWork' && teamId === 'all';
  const effectiveTeamIdFilter = teamId !== 'all' ? Number(teamId) : undefined;

  const workItemFilters = useMemo(
    () => ({
      searchTerm: searchQuery.trim() || undefined,
      statusId: statusId !== 'all' ? Number(statusId) : undefined,
      statusCode: statusId === 'all' ? statusCode : undefined,
      priorityId: priorityId !== 'all' ? Number(priorityId) : undefined,
      itemTypeId: itemTypeId !== 'all' ? Number(itemTypeId) : undefined,
      projectId: projectId !== 'all' ? Number(projectId) : undefined,
      teamId: effectiveTeamIdFilter,
      assigneeUserId: activeTab === 'assignedToMe' ? numericUserId : undefined,
      leadUserId: activeTab === 'leadTasks' ? numericUserId : undefined,
      testerUserId: activeTab === 'qaQueue' ? numericUserId : undefined,
    }),
    [activeTab, effectiveTeamIdFilter, itemTypeId, numericUserId, priorityId, projectId, searchQuery, statusCode, statusId]
  );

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
  } = useInfiniteWorkItemsQuery(workItemFilters, 20, !isReviewQueueUnavailable && !isTeamSelectionRequired);

  const tasks: TaskItem[] = useMemo(() => {
    if (isReviewQueueUnavailable) return [];
    const seen = new Set<number>();
    const out: TaskItem[] = [];
    for (const page of data?.pages ?? []) {
      for (const dto of page) {
        if (!seen.has(dto.id)) {
          seen.add(dto.id);
          out.push(mapWorkItemListToTaskItem(dto));
        }
      }
    }
    return out;
  }, [data?.pages, isReviewQueueUnavailable]);

  const rows = useMemo(() => groupTasksToRows(tasks, groupBy), [tasks, groupBy]);
  const quickActionsCtrl = useTaskQuickActionsController(tasks, onSelectTask);

  const { statusChips, overflowStatuses } = useMemo(() => {
    const FREQUENT_CODES = new Set([
      'OPEN',
      'ASSIGNED_TO_LEAD',
      'IN_PROGRESS',
      'LEAD_REVIEW',
      'UNDER_TEST',
      'REOPENED',
      'COMPLETED',
      'CLOSED',
    ]);
    const sortedStatuses = [...(catalogs?.statuses ?? [])].sort(
      (a, b) => a.displayOrder - b.displayOrder
    );
    if (sortedStatuses.length === 0) {
      return {
        statusChips: [
          { key: 'all', label: t('tasks.statusAll') },
          { key: 'code:OPEN', label: t('tasks.statusOpen') },
          { key: 'code:ASSIGNED_TO_LEAD', label: t('tasks.statusAssignedToLead') },
          { key: 'code:IN_PROGRESS', label: t('tasks.statusInProgress') },
          { key: 'code:LEAD_REVIEW', label: t('tasks.statusWithLead') },
          { key: 'code:UNDER_TEST', label: t('tasks.statusWithQa') },
          { key: 'code:REOPENED', label: t('tasks.statusReopened') },
          { key: 'code:COMPLETED', label: t('tasks.statusCompleted') },
          { key: 'code:CLOSED', label: t('tasks.statusClosed') },
        ],
        overflowStatuses: [] as typeof sortedStatuses,
      };
    }

    const resolveStatusLabel = (s: (typeof sortedStatuses)[number]) => {
      const code = (s.statusCode || '').trim().toUpperCase();
      if (code === 'LEAD_REVIEW') return t('tasks.statusWithLead');
      if (code === 'UNDER_TEST') return t('tasks.statusWithQa');
      if (code === 'ASSIGNED_TO_LEAD') return s.statusName || t('tasks.statusAssignedToLead');
      return s.statusName || s.statusCode || String(s.id);
    };

    const frequent = sortedStatuses.filter((s) =>
      FREQUENT_CODES.has((s.statusCode || '').trim().toUpperCase())
    );
    const primaryList = frequent.length > 0 ? frequent : sortedStatuses.slice(0, 5);
    const primaryIds = new Set(primaryList.map((s) => s.id));
    const overflow = sortedStatuses.filter((s) => !primaryIds.has(s.id));
    const activeOverflow = overflow.find((s) => String(s.id) === statusId);

    const chips = [
      { key: 'all', label: t('tasks.statusAll') },
      ...primaryList.map((s) => ({
        key: String(s.id),
        label: resolveStatusLabel(s),
      })),
    ];
    if (overflow.length > 0) {
      chips.push({
        key: '__more__',
        label: activeOverflow
          ? resolveStatusLabel(activeOverflow)
          : t('nav.more'),
      });
    }
    return { statusChips: chips, overflowStatuses: overflow };
  }, [catalogs?.statuses, statusId, t]);

  const activeStatusChipKey =
    overflowStatuses.some((s) => String(s.id) === statusId)
      ? '__more__'
      : statusId !== 'all'
        ? statusId
        : statusCode
          ? `code:${statusCode}`
          : 'all';

  const queueTabs = useMemo(() => {
    const tabs: Array<{ key: 'all' | 'assignedToMe' | 'teamWork' | 'leadTasks' | 'qaQueue'; label: string }> = [
      { key: 'all', label: t('tasks.allTasks') },
    ];
    if (numericUserId) {
      tabs.push({ key: 'assignedToMe', label: t('tasks.assignedToMe') });
    }
    if (teamOptions.length > 0 || selectedTeamNumeric !== undefined) {
      tabs.push({ key: 'teamWork', label: t('tasks.teamWork') });
    }
    if (numericUserId && (capabilities.canAssign || capabilities.canEdit || effective?.isGlobalAdminOrManager)) {
      tabs.push({ key: 'leadTasks', label: t('tasks.leadTasks') });
    }
    if (numericUserId && (qaCaps.canVerify || effective?.isGlobalAdminOrManager)) {
      tabs.push({ key: 'qaQueue', label: t('tasks.statusQa') });
    }
    return tabs;
  }, [capabilities.canAssign, capabilities.canEdit, effective?.isGlobalAdminOrManager, numericUserId, qaCaps.canVerify, selectedTeamNumeric, t, teamOptions.length]);

  const activeFilterCount =
    (statusId !== 'all' || statusCode ? 1 : 0) +
    (priorityId !== 'all' ? 1 : 0) +
    (itemTypeId !== 'all' ? 1 : 0) +
    (projectId !== 'all' ? 1 : 0) +
    (teamId !== 'all' ? 1 : 0) +
    (groupBy !== 'none' ? 1 : 0);

  const filterGroups: FilterGroup[] = useMemo(
    () => [
      {
        id: 'priorityId',
        label: t('tasks.priorityLabel'),
        options: [
          { key: 'all', label: t('common.all') },
          ...(catalogs?.priorities ?? [])
            .filter((p) => p.isActive)
            .map((p) => ({
              key: String(p.id),
              label: p.priorityName || p.priorityCode || String(p.id),
            })),
        ],
      },
      {
        id: 'itemTypeId',
        label: t('masters.workItemType.title'),
        options: [
          { key: 'all', label: t('common.all') },
          ...(catalogs?.itemTypes ?? [])
            .filter((it) => it.isActive)
            .map((it) => ({
              key: String(it.id),
              label: it.typeName || it.typeCode || String(it.id),
            })),
        ],
      },
      {
        id: 'projectId',
        label: t('nav.projects'),
        options: [
          { key: 'all', label: t('common.all') },
          ...projectOptions.map((p) => ({ key: String(p.id), label: `${p.projectKey} · ${p.projectName}` })),
        ],
      },
      {
        id: 'teamId',
        label: t('nav.teams'),
        options: [
          { key: 'all', label: t('common.all') },
          ...teamOptions.map((tm) => ({ key: String(tm.id), label: tm.teamName })),
        ],
      },
      {
        id: 'groupBy',
        label: t('tasks.groupMenuLabel'),
        options: (['none', 'date', 'employee'] as TaskGroupOption[]).map((grp) => ({
          key: grp,
          label: t(GROUP_LABEL_KEYS[grp]),
        })),
      },
    ],
    [catalogs, projectOptions, t, teamOptions]
  );

  const canCreateTask = mayCreateTask && Boolean(onNavigateAssign);

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.titleBlock}>
              <AppText variant="h2" weight="500">{t('tasks.title')}</AppText>
              {initialDivisionId || initialPeriod ? (
                <AppText testID="tasks-unsupported-filter-note" variant="caption" tone="muted">
                  {t('tasks.unsupportedFilterNotice')}
                </AppText>
              ) : null}
            </View>
            {canCreateTask ? (
              <AppButton testID="tasks-create-btn" label={t('tasks.assignTask')} size="sm" onPress={onNavigateAssign} />
            ) : null}
          </View>

          <FilterTriggerBar
            searchValue={searchQuery}
            onChangeSearch={setSearchQuery}
            searchPlaceholder={t('tasks.searchPlaceholder')}
            activeFilterCount={activeFilterCount}
            onPressFilter={() => setFilterVisible(true)}
            appliedSummary={activeFilterCount > 0 ? `${activeFilterCount} ${t('common.active')}` : null}
            onResetFilters={() => {
              setStatusId('all');
              setStatusCode(undefined);
              setPriorityId('all');
              setItemTypeId('all');
              setProjectId('all');
              setTeamId('all');
              setGroupBy('none');
            }}
          />
        </View>
      }
      filterBar={
        <View style={styles.filterBarStack}>
          <SegmentedTabs
            tabs={queueTabs}
            activeKey={activeTab === 'reviewQueue' ? 'all' : activeTab}
            onChange={(k) => {
              hasManualTabRef.current = true;
              setActiveTab(k as 'all' | 'leadTasks' | 'assignedToMe' | 'teamWork' | 'qaQueue');
            }}
          />
          {activeTab === 'teamWork' && teamOptions.length > 0 ? (
            <FilterChips
              options={teamOptions.map((tm) => ({ key: String(tm.id), label: tm.teamName }))}
              selectedKey={teamId}
              onSelect={(k) => setTeamId(k)}
            />
          ) : null}
          <FilterChips
            options={statusChips}
            selectedKey={activeStatusChipKey}
            onSelect={(k) => {
              if (k === '__more__') {
                setStatusOverflowVisible(true);
                return;
              }
              if (k === 'all') {
                setStatusId('all');
                setStatusCode(undefined);
              } else if (k.startsWith('code:')) {
                setStatusId('all');
                setStatusCode(k.slice(5));
              } else {
                setStatusId(k);
                setStatusCode(undefined);
              }
            }}
          />
        </View>
      }
    >
      {isReviewQueueUnavailable ? (
        <View testID="tasks-review-queue-deferred">
          <EmptyState
            title={t('tasks.reviewQueue')}
            description={t('tasks.reviewQueueDeferred')}
            actionLabel={t('home.allDivisions')}
            onAction={() => setActiveTab('all')}
          />
        </View>
      ) : isTeamSelectionRequired ? (
        <View testID="tasks-team-selection-required">
          <EmptyState
            title={t('tasks.teamWork')}
            description={t('tasks.selectTeamPrompt')}
          />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={rows}
          {...dockScrollProps}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) =>
            item.type === 'header' ? (
              <View style={styles.groupHeader}>
                <AppText variant="captionMedium" color={theme.primary} weight="600">
                  {item.title} ({item.count})
                </AppText>
              </View>
            ) : (
              <TaskCard
                task={item.task}
                quickActions={quickActionsCtrl.getQuickActions(item.task)}
                onQuickAction={(action) => quickActionsCtrl.handleQuickAction(item.task, action)}
                onOpenOverflow={() => quickActionsCtrl.openOverflow(item.task)}
                actionPending={quickActionsCtrl.isActionPending}
                onPress={() => onSelectTask(item.task.id)}
              />
            )
          }
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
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
                actionLabel={canCreateTask ? t('tasks.assignTask') : undefined}
                onAction={canCreateTask ? onNavigateAssign : undefined}
              />
            ) : undefined
          }
        />
      )}

      <FilterBottomSheet
        visible={filterVisible}
        groups={filterGroups}
        appliedValues={{ priorityId, itemTypeId, projectId, teamId, groupBy }}
        defaultValues={{
          priorityId: 'all',
          itemTypeId: 'all',
          projectId: 'all',
          teamId: 'all',
          groupBy: 'none',
        }}
        onApply={(vals) => {
          setPriorityId(vals.priorityId || 'all');
          setItemTypeId(vals.itemTypeId || 'all');
          setProjectId(vals.projectId || 'all');
          setTeamId(vals.teamId || 'all');
          setGroupBy((vals.groupBy as TaskGroupOption) || 'none');
        }}
        onClose={() => setFilterVisible(false)}
      />

      <BottomSheet
        visible={statusOverflowVisible}
        title={t('tasks.moreStatuses')}
        onClose={() => setStatusOverflowVisible(false)}
      >
        <View style={styles.overflowList}>
          {overflowStatuses.map((s) => {
            const key = String(s.id);
            const selected = statusId === key;
            return (
              <Pressable
                key={key}
                testID={`status-overflow-option-${key}`}
                onPress={() => {
                  setStatusId(key);
                  setStatusCode(undefined);
                  setStatusOverflowVisible(false);
                }}
                style={[
                  styles.overflowOption,
                  {
                    borderColor: selected ? theme.primary : theme.border,
                    backgroundColor: selected ? theme.expressiveBlueSoft : theme.surface,
                  },
                ]}
              >
                <AppText
                  variant="bodyMedium"
                  weight={selected ? '600' : '500'}
                  color={selected ? theme.primary : theme.text}
                >
                  {s.statusName || s.statusCode || key}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      <TaskQuickActionSheets controller={quickActionsCtrl} />
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingTop: 12, paddingBottom: 8, gap: 12 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  titleBlock: { flex: 1, gap: 2 },
  filterBarStack: { gap: 8 },
  groupHeader: { paddingVertical: 8, paddingHorizontal: 4 },
  listContent: { paddingTop: 8, paddingBottom: 96, gap: 8 },
  overflowList: { gap: 8 },
  overflowOption: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 8, borderWidth: 1 },
});
