import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
import { TeamDetailScreen } from '@/features/teams/screens/TeamDetailScreen';
import { TeamListScreen } from '@/features/teams/screens/TeamListScreen';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import type { TeamsStackParamList } from './navigation.types';
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<TeamsStackParamList>();

export const TeamsNavigator: React.FC = () => {
  const { emit } = useFeedbackStore();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="TeamList">
        {(props) => (
          <RouteGuard
            routeName="TeamList"
            onGoHome={() => props.navigation.getParent()?.navigate('HomeTab', { screen: 'Home' })}
          >
            <TeamListScreen />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="TeamDetail">
        {(props) => (
          <RouteGuard routeName="TeamDetail" onGoHome={() => props.navigation.goBack()}>
            <TeamDetailScreen />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<TeamsStackParamList, 'AssignTask'>) => (
          <RouteGuard routeName="AssignTask" onGoHome={() => props.navigation.goBack()}>
            <AssignTaskScreen
              initialRecipientId={props.route.params?.recipientId}
              initialDivisionId={props.route.params?.divisionId}
              initialTeamId={props.route.params?.teamId}
              initialProjectId={props.route.params?.projectId}
              onBack={() => props.navigation.goBack()}
              onSuccess={() => {
                emit('task.assigned', { message: 'Task assigned successfully.' });
                props.navigation.goBack();
              }}
            />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="TaskDetail">
        {(props: NativeStackScreenProps<TeamsStackParamList, 'TaskDetail'>) => (
          <RouteGuard routeName="TaskDetail" onGoHome={() => props.navigation.goBack()}>
            <TaskDetailScreen
              taskId={props.route.params.taskId}
              onBack={() => props.navigation.goBack()}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
