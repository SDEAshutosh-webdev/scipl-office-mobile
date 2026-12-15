import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './navigation.types';
import { linkingConfig } from './linking.config';
import { AuthNavigator } from './AuthNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { AppLockScreen } from '@/features/auth/screens/AppLockScreen';
import { StartupRecoveryScreen } from '@/features/auth/screens/StartupRecoveryScreen';
import { useSessionStore } from '@/engines/session/session.service';
import { useLanguageStore } from '@/i18n';
import { realtimeService } from '@/engines/realtime/realtime.service';
import { usePermissionRefresh } from '@/engines/session/usePermissionRefresh';
import { appLockService } from '@/engines/app-lock/appLock.service';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function shouldShowAppLockScreen(params: {
  platformOs: string;
  isAuthenticated: boolean;
  appLockEnabled: boolean;
  isLocked: boolean;
}): boolean {
  return (
    params.platformOs !== 'web' &&
    params.isAuthenticated &&
    params.appLockEnabled &&
    params.isLocked
  );
}

export const RootNavigator: React.FC = () => {
  const {
    isAuthenticated,
    isLocked,
    appLockEnabled,
    isRestoring,
    startupStatus,
    restoreErrorKind,
    organisationId,
    restoreSession,
    signOut,
  } = useSessionStore();

  usePermissionRefresh();

  useEffect(() => {
    void useLanguageStore.getState().hydrateLanguage();
    if (Platform.OS !== 'web') {
      appLockService.initialize();
    }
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

  if (startupStatus === 'initializing' || startupStatus === 'restoring' || isRestoring) {
    return <StartupRecoveryScreen mode="loading" />;
  }

  if (startupStatus === 'recovery' && !isAuthenticated) {
    return (
      <StartupRecoveryScreen
        mode="recovery"
        errorKind={restoreErrorKind}
        onRetry={restoreSession}
        onSignOut={signOut}
      />
    );
  }

  const shouldShowAppLock = shouldShowAppLockScreen({
    platformOs: Platform.OS,
    isAuthenticated,
    appLockEnabled,
    isLocked,
  });

  return (
    <NavigationContainer linking={linkingConfig}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : shouldShowAppLock ? (
          <Stack.Screen name="AppLock" component={AppLockScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
