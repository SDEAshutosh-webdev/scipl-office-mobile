import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { TasksStackParamList } from './navigation.types';
import { TaskListScreen } from '@/features/tasks/screens/TaskListScreen';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { BulkAssignScreen } from '@/features/tasks/screens/BulkAssignScreen';
import { RecurringAssignScreen } from '@/features/tasks/screens/RecurringAssignScreen';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<TasksStackParamList>();

export const TaskNavigator: React.FC = () => {
  const { emit } = useFeedbackStore();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="TaskList">
        {(props: NativeStackScreenProps<TasksStackParamList, 'TaskList'>) => (
          <TaskListScreen
            initialTab={props.route.params?.initialTab || 'all'}
            initialStatus={props.route.params?.statusFilter}
            initialDivisionId={props.route.params?.divisionId ?? null}
            initialPeriod={props.route.params?.period}
            onSelectTask={(taskId) => props.navigation.navigate('TaskDetail', { taskId })}
            onNavigateAssign={() => props.navigation.navigate('AssignTask', {})}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="TaskDetail">
        {(props: NativeStackScreenProps<TasksStackParamList, 'TaskDetail'>) => (
          <TaskDetailScreen
            taskId={props.route.params.taskId}
            onBack={() => props.navigation.goBack()}
            onActionComplete={(action) => {
              emit('task.closed', {
                message: `Task action '${action}' completed successfully.`,
              });
            }}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<TasksStackParamList, 'AssignTask'>) => (
          <RouteGuard routeName="AssignTask" onGoHome={() => props.navigation.goBack()}>
            <AssignTaskScreen
              initialRecipientId={props.route.params?.recipientId}
              initialDivisionId={props.route.params?.divisionId}
              initialTeamId={props.route.params?.teamId}
              initialProjectId={props.route.params?.projectId}
              initialParentWorkItemId={props.route.params?.parentWorkItemId}
              onBack={() => props.navigation.goBack()}
              onSuccess={(taskId) => {
                props.navigation.goBack();
                emit('task.assigned', {
                  message: 'Task assigned successfully.',
                  actionLabel: 'View',
                  onAction: () => props.navigation.navigate('TaskDetail', { taskId }),
                });
              }}
              onSwitchToBulk={() => props.navigation.replace('BulkAssign')}
              onSwitchToRecurring={() => props.navigation.replace('RecurringAssign')}
            />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="BulkAssign">
        {(props: NativeStackScreenProps<TasksStackParamList, 'BulkAssign'>) => (
          <RouteGuard routeName="BulkAssign" onGoHome={() => props.navigation.goBack()}>
            <BulkAssignScreen
              onBack={() => props.navigation.goBack()}
              onSuccess={() => {
                props.navigation.goBack();
                emit('task.assigned', {
                  message: 'Bulk task assignments queued successfully.',
                });
              }}
              onSwitchToSingle={() => props.navigation.replace('AssignTask', {})}
            />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="RecurringAssign">
        {(props: NativeStackScreenProps<TasksStackParamList, 'RecurringAssign'>) => (
          <RouteGuard routeName="RecurringAssign" onGoHome={() => props.navigation.goBack()}>
            <RecurringAssignScreen
              onBack={() => props.navigation.goBack()}
              onSuccess={() => {
                props.navigation.goBack();
                emit('task.assigned', {
                  message: 'Recurring task schedule saved.',
                });
              }}
              onSwitchToSingle={() => props.navigation.replace('AssignTask', {})}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
