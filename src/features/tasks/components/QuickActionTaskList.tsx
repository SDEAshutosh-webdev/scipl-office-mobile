import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { TaskItem } from '@/contracts/models';
import { TaskCard } from './TaskCard';
import { TaskQuickActionSheets } from './TaskQuickActionSheets';
import { useTaskQuickActionsController } from '../hooks/useTaskQuickActionsController';

export interface QuickActionTaskListProps {
  tasks: readonly TaskItem[];
  showAssignee?: boolean;
  onSelectTask: (taskId: string) => void;
}

export const QuickActionTaskList: React.FC<QuickActionTaskListProps> = ({
  tasks,
  showAssignee = true,
  onSelectTask,
}) => {
  const ctrl = useTaskQuickActionsController(tasks, onSelectTask);

  return (
    <View style={styles.list}>
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          showAssignee={showAssignee}
          quickActions={ctrl.getQuickActions(task)}
          onQuickAction={(action) => ctrl.handleQuickAction(task, action)}
          onOpenOverflow={() => ctrl.openOverflow(task)}
          actionPending={ctrl.isActionPending}
          onPress={() => onSelectTask(task.id)}
        />
      ))}
      <TaskQuickActionSheets controller={ctrl} />
    </View>
  );
};

const styles = StyleSheet.create({
  list: { gap: 4 },
});
