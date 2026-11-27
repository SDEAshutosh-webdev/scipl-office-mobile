import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList } from './navigation.types';
import { HomeScreen } from '@/features/dashboard/screens/HomeScreen';
import { DivisionDetailScreen } from '@/features/divisions/screens/DivisionDetailScreen';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { BulkAssignScreen } from '@/features/tasks/screens/BulkAssignScreen';
import { RecurringAssignScreen } from '@/features/tasks/screens/RecurringAssignScreen';
import { NotificationInboxScreen } from '@/features/notifications/screens/NotificationInboxScreen';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';

const Stack = createNativeStackNavigator<HomeStackParamList>();

export const HomeNavigator: React.FC = () => {
  const { emit } = useFeedbackStore();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="Home">
        {(props) => (
          <HomeScreen
            onNavigateAssign={() => props.navigation.navigate('AssignTask', {})}
            onNavigateTasks={(tab) => {
              // Navigate to TasksTab via parent navigator
              const parent = props.navigation.getParent();
              if (parent) {
                parent.navigate('TasksTab', { screen: 'TaskList', params: { initialTab: tab || 'all' } });
              }
            }}
            onSelectTask={(taskId) => props.navigation.navigate('TaskDetail', { taskId })}
            onSelectDivision={(divisionId) => props.navigation.navigate('DivisionDetail', { divisionId })}
            onNavigateAttendance={() => {
              const parent = props.navigation.getParent();
              if (parent) {
                parent.navigate('AttendanceTab', { screen: 'Attendance' });
              }
            }}
            onNavigateNotifications={() => props.navigation.navigate('NotificationInbox')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="DivisionDetail">
        {(props: NativeStackScreenProps<HomeStackParamList, 'DivisionDetail'>) => (
          <DivisionDetailScreen
            divisionId={props.route.params.divisionId}
            onBack={() => props.navigation.goBack()}
            onAssignToDivision={() =>
              props.navigation.navigate('AssignTask', { divisionId: props.route.params.divisionId })
            }
            onSelectTask={(taskId) => props.navigation.navigate('TaskDetail', { taskId })}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="TaskDetail">
        {(props: NativeStackScreenProps<HomeStackParamList, 'TaskDetail'>) => (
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
        {(props: NativeStackScreenProps<HomeStackParamList, 'AssignTask'>) => (
          <AssignTaskScreen
            initialRecipientId={props.route.params?.recipientId}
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
        )}
      </Stack.Screen>

      <Stack.Screen name="BulkAssign">
        {(props: NativeStackScreenProps<HomeStackParamList, 'BulkAssign'>) => (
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
        )}
      </Stack.Screen>

      <Stack.Screen name="RecurringAssign">
        {(props: NativeStackScreenProps<HomeStackParamList, 'RecurringAssign'>) => (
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
        )}
      </Stack.Screen>

      <Stack.Screen name="NotificationInbox">
        {(props: NativeStackScreenProps<HomeStackParamList, 'NotificationInbox'>) => (
          <NotificationInboxScreen
            onBack={() => props.navigation.goBack()}
            onSelectTask={(taskId) => {
              props.navigation.navigate('TaskDetail', { taskId });
            }}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
