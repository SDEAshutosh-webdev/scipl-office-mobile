import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/core/query/client';
import { ThemeProvider } from '@/design-system/themes/ThemeContext';
import { Toast } from '@/design-system/components/Toast';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { RootNavigator } from '@/navigation/RootNavigator';

const FeedbackHost: React.FC = () => {
  const { currentToast, dismissToast } = useFeedbackStore();

  if (!currentToast) {
    return null;
  }

  return (
    <View style={styles.toastHost} pointerEvents="box-none">
      <Toast
        message={currentToast.message}
        actionLabel={currentToast.actionLabel}
        onAction={currentToast.onAction}
        onDismiss={dismissToast}
      />
    </View>
  );
};

export const App: React.FC = () => {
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
