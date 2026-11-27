import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { SearchBar } from '@/design-system/components/SearchBar';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { TaskCard } from '../components/TaskCard';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { TaskItem } from '@/contracts/models';

export interface TaskListScreenProps {
  initialTab?: 'all' | 'assignedByMe' | 'assignedToMe';
  onSelectTask: (taskId: string) => void;
  onNavigateAssign?: () => void;
}

export const TaskListScreen: React.FC<TaskListScreenProps> = ({
  initialTab = 'all',
  onSelectTask,
  onNavigateAssign,
}) => {
  const { activeWorkspaceId } = useSessionStore();
  const [activeTab, setActiveTab] = useState<'all' | 'assignedByMe' | 'assignedToMe'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const statusFilter = undefined;

  const { data: tasks = [], isLoading, refetch } = useQuery<TaskItem[]>({
    queryKey: queryKeys.taskList(activeWorkspaceId, {
      tab: activeTab,
      status: statusFilter,
      query: searchQuery,
    }),
    queryFn: () => apiClient.get<TaskItem[]>('/tasks', {
      params: {
        query: searchQuery || undefined,
        status: statusFilter,
      },
    }),
  });

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === 'assignedByMe') {
      return t.assignedBy.id === 'emp_1';
    }
    if (activeTab === 'assignedToMe') {
      return t.assignedTo.id === 'emp_101';
    }
    return true;
  });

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
        <SegmentedTabs
          tabs={[
            { key: 'all', label: 'All Tasks', count: tasks.length },
            { key: 'assignedByMe', label: 'Assigned by me' },
            { key: 'assignedToMe', label: 'Assigned to me' },
          ]}
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as any)}
        />
      }
    >
      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TaskCard task={item} onPress={() => onSelectTask(item.id)} />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={isLoading}
        onRefresh={refetch}
        ListEmptyComponent={
          !isLoading ? (
            <EmptyState
              title="No tasks found"
              description="No tasks match the selected filter criteria."
              actionLabel={onNavigateAssign ? 'Assign New Task' : undefined}
              onAction={onNavigateAssign}
            />
          ) : null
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
});
