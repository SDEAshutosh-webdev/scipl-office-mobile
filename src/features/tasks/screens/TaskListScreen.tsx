import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, ScrollView, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { SearchBar } from '@/design-system/components/SearchBar';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { TaskCard } from '../components/TaskCard';
import { useInfiniteTasksQuery } from '../hooks/useTasks';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskItem, TaskStatus } from '@/contracts/models';

export interface TaskListScreenProps {
  initialTab?: 'all' | 'assignedByMe' | 'assignedToMe';
  initialStatus?: TaskStatus | 'open' | 'all';
  initialDivisionId?: string | null;
  initialPeriod?: string;
  onSelectTask: (taskId: string) => void;
  onNavigateAssign?: () => void;
}

const STATUS_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All Status' },
  { key: 'open', label: 'Open' },
  { key: 'InProgress', label: 'In Progress' },
  { key: 'InReview', label: 'In Review' },
  { key: 'QA', label: 'QA' },
  { key: 'Closed', label: 'Closed' },
  { key: 'Hold', label: 'Hold' },
  { key: 'Reopened', label: 'Reopened' },
];

export const TaskListScreen: React.FC<TaskListScreenProps> = ({
  initialTab = 'all',
  initialStatus,
  initialDivisionId,
  initialPeriod,
  onSelectTask,
  onNavigateAssign,
}) => {
  const { theme, radius } = useAppTheme();
  const userId = useSessionStore((s) => s.user?.userId);
  const [activeTab, setActiveTab] = useState<'all' | 'assignedByMe' | 'assignedToMe'>(initialTab);
  const [activeStatus, setActiveStatus] = useState<string>(initialStatus || 'all');
  const [divisionId, setDivisionId] = useState<string | null>(initialDivisionId ?? null);
  const [period, setPeriod] = useState<string | undefined>(initialPeriod);
  const [searchQuery, setSearchQuery] = useState('');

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

  const statusFilter =
    activeStatus === 'all' || activeStatus === 'open' ? undefined : activeStatus;

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteTasksQuery({
    query: searchQuery || undefined,
    status: statusFilter,
    divisionId: divisionId || undefined,
    period,
    assignedById: activeTab === 'assignedByMe' ? userId : undefined,
    assignedToId: activeTab === 'assignedToMe' ? userId : undefined,
  });

  const tasks: TaskItem[] = data?.pages.flatMap((p) => p.items) ?? [];
  const filteredTasks =
    activeStatus === 'open'
      ? tasks.filter((t) => t.status !== 'Closed')
      : tasks;

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <AppText variant="h1" weight="700">
              Tasks
            </AppText>
            {onNavigateAssign && (
              <AppButton
                label="+ Assign Task"
                size="sm"
                onPress={onNavigateAssign}
              />
            )}
          </View>
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by title, team, person..."
          />
        </View>
      }
      filterBar={
        <View style={styles.filterBarContainer}>
          <SegmentedTabs
            tabs={[
              { key: 'all', label: 'All Tasks', count: tasks.length },
              { key: 'assignedByMe', label: 'Assigned by me' },
              { key: 'assignedToMe', label: 'Assigned to me' },
            ]}
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k as any)}
          />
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
                    {f.label}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      }
    >
      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TaskCard task={item} onPress={() => onSelectTask(item.id)} />
        )}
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
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isError ? (
            <ErrorState
              title="Unable to load tasks"
              message={error instanceof Error ? error.message : 'Backend connection failed.'}
              onRetry={refetch}
            />
          ) : !isLoading ? (
            <EmptyState
              title="No tasks found"
              description="No tasks match the selected filter criteria."
              actionLabel={onNavigateAssign ? 'Assign New Task' : undefined}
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
    gap: 10,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
  },
  filterBarContainer: {
    gap: 8,
  },
  statusChipsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 6,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
  },
});
