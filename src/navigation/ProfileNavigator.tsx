import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProfileStackParamList } from './navigation.types';
import { ProfileSettingsScreen } from '@/features/profile/screens/ProfileSettingsScreen';
import { WorkspaceSelectScreen } from '@/features/auth/screens/WorkspaceSelectScreen';
import { ComponentPlaygroundScreen } from '@/design-system/playground/ComponentPlaygroundScreen';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export const ProfileNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="ProfileSettings">
        {(props: NativeStackScreenProps<ProfileStackParamList, 'ProfileSettings'>) => (
          <ProfileSettingsScreen
            onSwitchWorkspace={() => props.navigation.navigate('WorkspaceSelect')}
            onOpenPlayground={() => props.navigation.navigate('ComponentPlayground')}
          />
        )}
      </Stack.Screen>

      <Stack.Screen name="WorkspaceSelect">
        {(props: NativeStackScreenProps<ProfileStackParamList, 'WorkspaceSelect'>) => (
          <WorkspaceSelectScreen onSelected={() => props.navigation.goBack()} />
        )}
      </Stack.Screen>

      <Stack.Screen name="ComponentPlayground" component={ComponentPlaygroundScreen} />
    </Stack.Navigator>
  );
};
