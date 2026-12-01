import React from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from './navigation.types';
import { HomeNavigator } from './HomeNavigator';
import { TaskNavigator } from './TaskNavigator';
import { PeopleNavigator } from './PeopleNavigator';
import { ProfileNavigator } from './ProfileNavigator';
import { AdaptiveDockBar } from './AdaptiveDockBar';
import { RouteGuard } from './RouteGuard';
import { AttendanceScreen } from '@/features/attendance/screens/AttendanceScreen';
import { NotificationInboxScreen } from '@/features/notifications/screens/NotificationInboxScreen';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { EmptyState } from '@/design-system/components/EmptyState';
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
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  return (
    <Tab.Navigator
      tabBar={(props) => <AdaptiveDockBar {...props} />}
      screenOptions={{
        headerShown: false,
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
        options={{
          tabBarLabel: i18n.t('nav.compare'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="BarChart2" color={color} size={size} />
          ),
        }}
      />

      <Tab.Screen
        name="TrendsTab"
        component={TrendsUnavailableScreen}
        options={{
          tabBarLabel: i18n.t('nav.trends'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="TrendingUp" color={color} size={size} />
          ),
        }}
      />

      <Tab.Screen
        name="AlertsTab"
        options={{
          tabBarLabel: i18n.t('nav.alerts'),
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarIcon: ({ color, size }) => <AppIcon name="Bell" color={color} size={size} />,
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="AlertsTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <NotificationInboxScreen
              onBack={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
              onSelectTask={(taskId: string) => {
                props.navigation.navigate('TasksTab', {
                  screen: 'TaskDetail',
                  params: { taskId },
                });
              }}
            />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="TasksTab"
        options={{
          tabBarLabel: i18n.t('nav.tasks'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="CheckSquare" color={color} size={size} />
          ),
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="TasksTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <TaskNavigator />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="PeopleTab"
        options={{
          tabBarLabel: i18n.t('nav.people'),
          tabBarIcon: ({ color, size }) => <AppIcon name="Users" color={color} size={size} />,
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="PeopleTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <PeopleNavigator />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="AttendanceTab"
        options={{
          tabBarLabel: i18n.t('nav.attendance'),
          tabBarIcon: ({ color, size }) => <AppIcon name="Calendar" color={color} size={size} />,
        }}
      >
        {(props: any) => (
          <RouteGuard
            routeName="AttendanceTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <AttendanceScreen
              initialPeriod={props.route?.params?.period}
              initialDivisionId={props.route?.params?.divisionId}
              initialStatusFilter={props.route?.params?.statusFilter}
            />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{
          tabBarLabel: i18n.t('nav.profile'),
          tabBarIcon: ({ color, size }) => <AppIcon name="User" color={color} size={size} />,
        }}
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
