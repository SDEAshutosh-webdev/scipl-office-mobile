import React, { useEffect } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { logDevApiBaseUrlOnce } from '@/core/config';
import { queryClient } from '@/core/query/client';
import { ThemeProvider } from '@/design-system/themes/ThemeContext';
import { Toast } from '@/design-system/components/Toast';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useAppState } from '@/shared/hooks/useAppState';
import { RootNavigator } from '@/navigation/RootNavigator';

const FeedbackHost: React.FC = () => {
  const { currentToast, dismissToast, mascotEnabled } = useFeedbackStore();
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const isLocked = useSessionStore((s) => s.isLocked);
  const appState = useAppState();

  if (!currentToast || appState !== 'active') {
    return null;
  }

  if (isAuthenticated && isLocked && currentToast.sensitivity !== 'public') {
    return null;
  }

  return (
    <View style={styles.toastHost} pointerEvents="box-none">
      <Toast
        key={currentToast.id}
        message={currentToast.message}
        tone={currentToast.tone}
        showMascot={mascotEnabled}
        actionLabel={currentToast.actionLabel}
        onAction={currentToast.onAction}
        onDismiss={dismissToast}
      />
    </View>
  );
};

export const App: React.FC = () => {
  useEffect(() => {
    logDevApiBaseUrlOnce();
    void useFeedbackStore.getState().loadPreferences();
    if (__DEV__ && Platform.OS !== 'web' && process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC === 'true') {
      const { runDevNativeSecureStorageHarness } = require('@/native/diagnostics/secureStorageHarness.dev');
      void runDevNativeSecureStorageHarness();
    }
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <View style={styles.container}>
            <RootNavigator />
            <FeedbackHost />
          </View>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
};

export default App;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toastHost: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    zIndex: 9999,
  },
});
