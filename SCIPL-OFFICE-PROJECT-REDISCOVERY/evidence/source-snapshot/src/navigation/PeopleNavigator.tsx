import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { PeopleStackParamList } from './navigation.types';
import { EmployeeDirectoryScreen } from '@/features/employees/screens/EmployeeDirectoryScreen';
import { EmployeeDetailScreen } from '@/features/employees/screens/EmployeeDetailScreen';
import { TeamDetailScreen } from '@/features/teams/screens/TeamDetailScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<PeopleStackParamList>();

export const PeopleNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="EmployeeDirectory">
        {(props) => (
          <RouteGuard
            routeName="EmployeeDirectory"
            onGoHome={() => props.navigation.getParent()?.navigate('HomeTab')}
          >
            <EmployeeDirectoryScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="EmployeeDetail">
        {(props) => (
          <RouteGuard
            routeName="EmployeeDetail"
            onGoHome={() => props.navigation.goBack()}
          >
            <EmployeeDetailScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="TeamDetail">
        {(props) => (
          <RouteGuard
            routeName="TeamDetail"
            onGoHome={() => props.navigation.goBack()}
          >
            <TeamDetailScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<PeopleStackParamList, 'AssignTask'>) => (
          <RouteGuard
            routeName="AssignTask"
            onGoHome={() => props.navigation.goBack()}
          >
            <AssignTaskScreen
              onBack={() => props.navigation.goBack()}
              onSuccess={() => props.navigation.goBack()}
              initialRecipientId={props.route.params?.recipientId}
              initialDivisionId={props.route.params?.divisionId}
              initialTeamId={props.route.params?.teamId}
              initialProjectId={props.route.params?.projectId}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
