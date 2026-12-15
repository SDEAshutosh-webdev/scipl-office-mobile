import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProjectDetailScreen } from '@/features/projects/screens/ProjectDetailScreen';
import { ProjectListScreen } from '@/features/projects/screens/ProjectListScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import type { ProjectsStackParamList } from './navigation.types';
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<ProjectsStackParamList>();

export const ProjectsNavigator: React.FC = () => {
  const { emit } = useFeedbackStore();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="ProjectList">
        {(props) => (
          <RouteGuard
            routeName="ProjectList"
            onGoHome={() => props.navigation.getParent()?.navigate('HomeTab', { screen: 'Home' })}
          >
            <ProjectListScreen />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="ProjectDetail">
        {(props) => (
          <RouteGuard routeName="ProjectDetail" onGoHome={() => props.navigation.goBack()}>
            <ProjectDetailScreen />
          </RouteGuard>
        )}
      </Stack.Screen>

      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<ProjectsStackParamList, 'AssignTask'>) => (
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
        {(props: NativeStackScreenProps<ProjectsStackParamList, 'TaskDetail'>) => (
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
