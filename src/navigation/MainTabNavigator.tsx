import React from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTabParamList } from './navigation.types';
import { HomeNavigator } from './HomeNavigator';
import { TaskNavigator } from './TaskNavigator';
import { PeopleNavigator } from './PeopleNavigator';
import { ProfileNavigator } from './ProfileNavigator';
import { AttendanceScreen } from '@/features/attendance/screens/AttendanceScreen';
import { NotificationInboxScreen } from '@/features/notifications/screens/NotificationInboxScreen';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { EmptyState } from '@/design-system/components/EmptyState';
import { useSessionStore } from '@/engines/session/session.service';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { i18n } from '@/i18n';

const Tab = createBottomTabNavigator<MainTabParamList>();

const UnavailableModuleScreen: React.FC<{ title: string; description: string }> = ({
  title,
  description,
}) => (
  <ScreenLayout>
    <View style={styles.unavailableContainer}>
      <AppText variant="h1" weight="700" style={styles.unavailableTitle}>
        {title}
      </AppText>
      <EmptyState title={title} description={description} />
    </View>
  </ScreenLayout>
);

const CompareUnavailableScreen: React.FC = () => (
  <UnavailableModuleScreen
    title={i18n.t('nav.compare')}
    description={i18n.t('nav.moduleUnavailable')}
  />
);

const TrendsUnavailableScreen: React.FC = () => (
  <UnavailableModuleScreen
    title={i18n.t('nav.trends')}
    description={i18n.t('nav.moduleUnavailable')}
  />
);

export const MainTabNavigator: React.FC = () => {
  const { theme, elevation } = useAppTheme();
  const insets = useSafeAreaInsets();
  const organisationId = useSessionStore((s) => s.organisationId);
  const canSee = useSessionStore((s) => s.canSee);
  const canAccess = useSessionStore((s) => s.canAccess);
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const isExecutiveNav =
    canAccess('dashboard.view', 'organisation', organisationId, organisationId) ||
    canAccess('divisions.view', 'organisation', organisationId, organisationId);
  const canReadEmployees = canSee('employees.read');

  const hiddenTabOption = {
    tabBarButton: () => null,
    tabBarItemStyle: { display: 'none' as const },
  };

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: Math.max(insets.bottom, 8) + 6,
          backgroundColor: theme.surface,
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 24,
          height: 62,
          paddingBottom: 8,
          paddingTop: 8,
          ...elevation.floating,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeNavigator}
        options={{
          tabBarLabel: i18n.t('nav.home'),
          tabBarIcon: ({ color, size }) => <AppIcon name="Home" color={color} size={size} />,
        }}
      />

      <Tab.Screen
        name="CompareTab"
        component={CompareUnavailableScreen}
        options={
          isExecutiveNav
            ? {
                tabBarLabel: i18n.t('nav.compare'),
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="BarChart2" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      />

      <Tab.Screen
        name="TrendsTab"
        component={TrendsUnavailableScreen}
        options={
          isExecutiveNav
            ? {
                tabBarLabel: i18n.t('nav.trends'),
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="TrendingUp" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      />

      <Tab.Screen
        name="AlertsTab"
        options={
          isExecutiveNav
            ? {
                tabBarLabel: i18n.t('nav.alerts'),
                tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="Bell" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      >
        {(props) => (
          <NotificationInboxScreen
            onBack={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
            onSelectTask={(taskId: string) => {
              props.navigation.navigate('TasksTab', {
                screen: 'TaskDetail',
                params: { taskId },
              });
            }}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="TasksTab"
        component={TaskNavigator}
        options={{
          tabBarLabel: i18n.t('nav.tasks'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="CheckSquare" color={color} size={size} />
          ),
        }}
      />

      <Tab.Screen
        name="PeopleTab"
        component={PeopleNavigator}
        options={
          !isExecutiveNav && canReadEmployees
            ? {
                tabBarLabel: i18n.t('nav.people'),
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="Users" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      />

      <Tab.Screen
        name="AttendanceTab"
        options={
          !isExecutiveNav
            ? {
                tabBarLabel: i18n.t('nav.attendance'),
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="Calendar" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      >
        {(props: any) => (
          <AttendanceScreen
            initialPeriod={props.route?.params?.period}
            initialDivisionId={props.route?.params?.divisionId}
            initialStatusFilter={props.route?.params?.statusFilter}
          />
        )}
      </Tab.Screen>

      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={
          !isExecutiveNav
            ? {
                tabBarLabel: i18n.t('nav.profile'),
                tabBarIcon: ({ color, size }) => (
                  <AppIcon name="User" color={color} size={size} />
                ),
              }
            : hiddenTabOption
        }
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  unavailableContainer: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  unavailableTitle: {
    marginBottom: 4,
  },
});
