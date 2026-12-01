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
import { EmployeeDirectoryScreen } from '@/features/employees/screens/EmployeeDirectoryScreen';
import { EmployeeDetailScreen } from '@/features/employees/screens/EmployeeDetailScreen';
import { TeamListScreen } from '@/features/teams/screens/TeamListScreen';
import { TeamDetailScreen } from '@/features/teams/screens/TeamDetailScreen';
import { ProjectListScreen } from '@/features/projects/screens/ProjectListScreen';
import { ProjectDetailScreen } from '@/features/projects/screens/ProjectDetailScreen';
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
            onNavigateAssign={(recipientId) =>
              props.navigation.navigate('AssignTask', recipientId ? { recipientId } : {})
            }
            onNavigateTasks={(params) => {
              const parent = props.navigation.getParent();
              if (parent) {
                parent.navigate('TasksTab', {
                  screen: 'TaskList',
                  params: {
                    initialTab: params?.tab || 'all',
                    statusFilter: params?.statusFilter,
                    divisionId: params?.divisionId,
                    period: params?.period,
                  },
                });
              }
            }}
            onSelectTask={(taskId) => props.navigation.navigate('TaskDetail', { taskId })}
            onSelectDivision={(divisionId) => props.navigation.navigate('DivisionDetail', { divisionId })}
            onSelectEmployee={(employeeId) => props.navigation.navigate('EmployeeDetail', { employeeId })}
            onNavigateDirectory={() => props.navigation.navigate('EmployeeDirectory')}
            onNavigateAttendance={(params) => {
              const parent = props.navigation.getParent();
              if (parent) {
                parent.navigate('AttendanceTab', {
                  screen: 'Attendance',
                  params: params ?? {},
                });
              }
            }}
            onNavigateNotifications={() => props.navigation.navigate('NotificationInbox')}
            onNavigateProfile={() => {
              const parent = props.navigation.getParent();
              if (parent) {
                parent.navigate('ProfileTab');
              }
            }}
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
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<HomeStackParamList, 'AssignTask'>) => (
          <AssignTaskScreen
            onBack={() => props.navigation.goBack()}
            onSuccess={() => {
              emit('task.assigned', {
                message: 'Task assigned successfully.',
              });
              props.navigation.goBack();
            }}
            onSwitchToBulk={() => props.navigation.navigate('BulkAssign')}
            onSwitchToRecurring={() => props.navigation.navigate('RecurringAssign')}
            initialRecipientId={props.route.params?.recipientId}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="BulkAssign">
        {(props: NativeStackScreenProps<HomeStackParamList, 'BulkAssign'>) => (
          <BulkAssignScreen
            onBack={() => props.navigation.goBack()}
            onSuccess={() => {
              emit('task.assigned', {
                message: 'Bulk task broadcast created successfully.',
              });
              props.navigation.goBack();
            }}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="RecurringAssign">
        {(props: NativeStackScreenProps<HomeStackParamList, 'RecurringAssign'>) => (
          <RecurringAssignScreen
            onBack={() => props.navigation.goBack()}
            onSuccess={() => {
              emit('task.assigned', {
                message: 'Recurring task schedule registered.',
              });
              props.navigation.goBack();
            }}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="NotificationInbox">
        {(props: NativeStackScreenProps<HomeStackParamList, 'NotificationInbox'>) => (
          <NotificationInboxScreen
            onBack={() => props.navigation.goBack()}
            onSelectTask={(taskId) => props.navigation.navigate('TaskDetail', { taskId })}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="EmployeeDirectory" component={EmployeeDirectoryScreen} />
      <Stack.Screen name="EmployeeDetail" component={EmployeeDetailScreen} />
      <Stack.Screen name="TeamList" component={TeamListScreen} />
      <Stack.Screen name="TeamDetail" component={TeamDetailScreen} />
      <Stack.Screen name="ProjectList" component={ProjectListScreen} />
      <Stack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
    </Stack.Navigator>
  );
};
