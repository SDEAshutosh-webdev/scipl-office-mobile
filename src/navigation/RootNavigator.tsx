import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './navigation.types';
import { linkingConfig } from './linking.config';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { AppLockScreen } from '@/features/auth/screens/AppLockScreen';
import { useSessionStore } from '@/engines/session/session.service';
import { realtimeService } from '@/engines/realtime/realtime.service';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isLocked, activeWorkspaceId } = useSessionStore();

  useEffect(() => {
    if (isAuthenticated && activeWorkspaceId) {
      realtimeService.connect(activeWorkspaceId);
      return () => {
        realtimeService.disconnect();
      };
    }
    return undefined;
  }, [isAuthenticated, activeWorkspaceId]);

  return (
    <NavigationContainer linking={linkingConfig}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : isLocked ? (
          <Stack.Screen name="AppLock" component={AppLockScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
