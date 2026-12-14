import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './navigation.types';
import { linkingConfig } from './linking.config';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { AppLockScreen } from '@/features/auth/screens/AppLockScreen';
import { useSessionStore } from '@/engines/session/session.service';
import { useLanguageStore } from '@/i18n';
import { realtimeService } from '@/engines/realtime/realtime.service';
import { appLockService } from '@/engines/app-lock/appLock.service';
import { useAppState } from '@/shared/hooks/useAppState';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isLocked, organisationId, restoreSession } = useSessionStore();
  const appState = useAppState();

  useEffect(() => {
    void useLanguageStore.getState().hydrateLanguage();
    appLockService.initialize();
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (isAuthenticated && organisationId) {
      realtimeService.connect(organisationId);
      return () => {
        realtimeService.disconnect();
      };
    }
    return undefined;
  }, [isAuthenticated, organisationId]);

  return (
    <NavigationContainer linking={linkingConfig}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : isLocked || appState !== 'active' ? (
          <Stack.Screen name="AppLock" component={AppLockScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
