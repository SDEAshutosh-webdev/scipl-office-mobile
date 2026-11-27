import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/core/query/client';
import { ThemeProvider, useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Toast } from '@/design-system/components/Toast';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { realtimeService } from '@/engines/realtime/realtime.service';

// Feature screens
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { AppLockScreen } from '@/features/auth/screens/AppLockScreen';
import { WorkspaceSelectScreen } from '@/features/auth/screens/WorkspaceSelectScreen';
import { HomeScreen } from '@/features/dashboard/screens/HomeScreen';
import { TaskListScreen } from '@/features/tasks/screens/TaskListScreen';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
import { AssignTaskScreen } from '@/features/tasks/screens/AssignTaskScreen';
import { BulkAssignScreen } from '@/features/tasks/screens/BulkAssignScreen';
import { RecurringAssignScreen } from '@/features/tasks/screens/RecurringAssignScreen';
import { NotificationInboxScreen } from '@/features/notifications/screens/NotificationInboxScreen';
import { DivisionDetailScreen } from '@/features/divisions/screens/DivisionDetailScreen';
import { AttendanceScreen } from '@/features/attendance/screens/AttendanceScreen';
import { ProfileSettingsScreen } from '@/features/profile/screens/ProfileSettingsScreen';

type ActiveTab = 'home' | 'tasks' | 'attendance' | 'profile';
type ActiveModal =
  | null
  | { type: 'taskDetail'; taskId: string }
  | { type: 'divisionDetail'; divisionId: string }
  | { type: 'assignTask'; recipientId?: string }
  | { type: 'bulkAssign' }
  | { type: 'recurringAssign' }
  | { type: 'notificationInbox' }
  | { type: 'workspaceSelect' };

const AppContent: React.FC = () => {
  const { theme } = useAppTheme();
  const { isAuthenticated, isLocked, activeWorkspaceId } = useSessionStore();
  const { currentToast, emit, dismissToast } = useFeedbackStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [taskInitialTab, setTaskInitialTab] = useState<'all' | 'assignedByMe' | 'assignedToMe'>('all');
  const [modal, setModal] = useState<ActiveModal>(null);

  useEffect(() => {
    if (isAuthenticated && activeWorkspaceId) {
      realtimeService.connect(activeWorkspaceId);
      return () => {
        realtimeService.disconnect();
      };
    }
    return undefined;
  }, [isAuthenticated, activeWorkspaceId]);

  // 1. Unauthenticated state
  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // 2. Locked state
  if (isLocked) {
    return <AppLockScreen />;
  }

  // 3. Modal views
  if (modal?.type === 'taskDetail') {
    return (
      <TaskDetailScreen
        taskId={modal.taskId}
        onBack={() => setModal(null)}
        onActionComplete={(action) => {
          emit('task.closed', {
            message: `Task action '${action}' completed successfully.`,
          });
        }}
      />
    );
  }

  if (modal?.type === 'divisionDetail') {
    return (
      <DivisionDetailScreen
        divisionId={modal.divisionId}
        onBack={() => setModal(null)}
        onAssignToDivision={() => setModal({ type: 'assignTask' })}
        onSelectTask={(taskId) => setModal({ type: 'taskDetail', taskId })}
      />
    );
  }

  if (modal?.type === 'assignTask') {
    return (
      <AssignTaskScreen
        initialRecipientId={modal.recipientId}
        onBack={() => setModal(null)}
        onSwitchToBulk={() => setModal({ type: 'bulkAssign' })}
        onSwitchToRecurring={() => setModal({ type: 'recurringAssign' })}
        onSuccess={(createdTaskId) => {
          setModal(null);
          // Routine single assignment returns to previous screen and shows Sathi toast with View action
          emit('task.assigned', {
            message: 'Task assigned successfully.',
            actionLabel: 'View',
            onAction: () => setModal({ type: 'taskDetail', taskId: createdTaskId }),
          });
        }}
      />
    );
  }

  if (modal?.type === 'bulkAssign') {
    return (
      <BulkAssignScreen
        onBack={() => setModal(null)}
        onSuccess={(count) => {
          setModal(null);
          emit('task.assigned', {
            message: `Successfully created ${count} independent tasks.`,
          });
        }}
      />
    );
  }

  if (modal?.type === 'recurringAssign') {
    return (
      <RecurringAssignScreen
        onBack={() => setModal(null)}
        onSuccess={(_scheduleId, count) => {
          setModal(null);
          emit('task.assigned', {
            message: `Recurring schedule activated for ${count} assignees.`,
          });
        }}
      />
    );
  }

  if (modal?.type === 'notificationInbox') {
    return (
      <NotificationInboxScreen
        onBack={() => setModal(null)}
        onSelectTask={(taskId) => setModal({ type: 'taskDetail', taskId })}
      />
    );
  }

  if (modal?.type === 'workspaceSelect') {
    return <WorkspaceSelectScreen onSelected={() => setModal(null)} />;
  }

  return (
    <View style={[styles.rootContainer, { backgroundColor: theme.background }]}>
      {/* Active Tab Screen */}
      <View style={styles.tabContent}>
        {activeTab === 'home' && (
          <HomeScreen
            onNavigateAssign={() => setModal({ type: 'assignTask' })}
            onNavigateTasks={(tab) => {
              setTaskInitialTab(tab || 'all');
              setActiveTab('tasks');
            }}
            onSelectTask={(taskId) => setModal({ type: 'taskDetail', taskId })}
            onSelectDivision={(divisionId) =>
              setModal({ type: 'divisionDetail', divisionId })
            }
            onNavigateAttendance={() => setActiveTab('attendance')}
            onNavigateNotifications={() => setModal({ type: 'notificationInbox' })}
          />
        )}

        {activeTab === 'tasks' && (
          <TaskListScreen
            initialTab={taskInitialTab}
            onSelectTask={(taskId) => setModal({ type: 'taskDetail', taskId })}
            onNavigateAssign={() => setModal({ type: 'assignTask' })}
          />
        )}

        {activeTab === 'attendance' && <AttendanceScreen />}

        {activeTab === 'profile' && (
          <ProfileSettingsScreen
            onSwitchWorkspace={() => setModal({ type: 'workspaceSelect' })}
          />
        )}
      </View>

      {/* Floating Sathi Toast Notification Host */}
      {currentToast && (
        <View style={styles.toastHost}>
          <Toast
            message={currentToast.message}
            actionLabel={currentToast.actionLabel}
            onAction={() => {
              if (currentToast.onAction) {
                currentToast.onAction();
              }
              dismissToast();
            }}
            tone={currentToast.tone}
            onDismiss={dismissToast}
          />
        </View>
      )}

      {/* Bottom Tab Bar */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.border,
          },
        ]}
      >
        <Pressable
          style={styles.tabItem}
          onPress={() => {
            setActiveTab('home');
            emit('navigation.select');
          }}
        >
          <AppText variant="title">🏠</AppText>
          <AppText
            variant="captionMedium"
            color={activeTab === 'home' ? theme.primary : theme.textMuted}
            weight={activeTab === 'home' ? '700' : '500'}
          >
            Home
          </AppText>
        </Pressable>

        <Pressable
          style={styles.tabItem}
          onPress={() => {
            setActiveTab('tasks');
            emit('navigation.select');
          }}
        >
          <AppText variant="title">📋</AppText>
          <AppText
            variant="captionMedium"
            color={activeTab === 'tasks' ? theme.primary : theme.textMuted}
            weight={activeTab === 'tasks' ? '700' : '500'}
          >
            Tasks
          </AppText>
        </Pressable>

        <Pressable
          style={styles.tabItem}
          onPress={() => {
            setActiveTab('attendance');
            emit('navigation.select');
          }}
        >
          <AppText variant="title">👥</AppText>
          <AppText
            variant="captionMedium"
            color={activeTab === 'attendance' ? theme.primary : theme.textMuted}
            weight={activeTab === 'attendance' ? '700' : '500'}
          >
            Attendance
          </AppText>
        </Pressable>

        <Pressable
          style={styles.tabItem}
          onPress={() => {
            setActiveTab('profile');
            emit('navigation.select');
          }}
        >
          <AppText variant="title">⚙️</AppText>
          <AppText
            variant="captionMedium"
            color={activeTab === 'profile' ? theme.primary : theme.textMuted}
            weight={activeTab === 'profile' ? '700' : '500'}
          >
            Settings
          </AppText>
        </Pressable>
      </View>
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider initialMode="light">
          <AppContent />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
  },
  toastHost: {
    position: 'absolute',
    bottom: 64,
    left: 0,
    right: 0,
    zIndex: 999,
  },
  tabBar: {
    flexDirection: 'row',
    height: 58,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 4,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    minWidth: 64,
    gap: 2,
  },
});
