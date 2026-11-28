import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { PeopleStackParamList } from './navigation.types';
import { EmployeeDirectoryScreen } from '@/features/employees/screens/EmployeeDirectoryScreen';
import { EmployeeDetailScreen } from '@/features/employees/screens/EmployeeDetailScreen';
import { TeamDetailScreen } from '@/features/teams/screens/TeamDetailScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';

const Stack = createNativeStackNavigator<PeopleStackParamList>();

export const PeopleNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="EmployeeDirectory" component={EmployeeDirectoryScreen} />
      <Stack.Screen name="EmployeeDetail" component={EmployeeDetailScreen} />
      <Stack.Screen name="TeamDetail" component={TeamDetailScreen} />
      <Stack.Screen name="AssignTask">
        {(props: NativeStackScreenProps<PeopleStackParamList, 'AssignTask'>) => (
          <AssignTaskScreen
            onBack={() => props.navigation.goBack()}
            onSuccess={() => props.navigation.goBack()}
            initialRecipientId={props.route.params?.recipientId}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
