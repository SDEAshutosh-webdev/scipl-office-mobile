import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from './navigation.types';
import { HomeNavigator } from './HomeNavigator';
import { TaskNavigator } from './TaskNavigator';
import { TeamsNavigator } from './TeamsNavigator';
import { ProjectsNavigator } from './ProjectsNavigator';
import { MastersNavigator } from './MastersNavigator';
import { PeopleNavigator } from './PeopleNavigator';
import { ProfileNavigator } from './ProfileNavigator';
import { AdaptiveDockBar } from './AdaptiveDockBar';
import { DesktopSidebar } from './DesktopSidebar';
import { RouteGuard } from './RouteGuard';
import { AttendanceScreen } from '@/features/attendance/screens/AttendanceScreen';
import { NotificationInboxScreen } from '@/features/notifications/screens/NotificationInboxScreen';
import { CompareScreen } from '@/features/analytics/screens/CompareScreen';
import { TrendsScreen } from '@/features/analytics/screens/TrendsScreen';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { useNotificationInboxQuery } from '@/features/notifications/hooks/useNotifications';
import { useTranslation } from '@/i18n';

/** Keeps the unread badge in step with the server without re-rendering the navigator. */
const UnreadBadgeSync: React.FC = () => {
  useNotificationInboxQuery();
  return null;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

const HomeRoute: React.FC = () => (
  <RouteGuard routeName="HomeTab">
    <HomeNavigator />
  </RouteGuard>
);

const CompareRoute: React.FC = () => (
  <RouteGuard routeName="CompareTab">
    <CompareScreen />
  </RouteGuard>
);

const TrendsRoute: React.FC = () => (
  <RouteGuard routeName="TrendsTab">
    <TrendsScreen />
  </RouteGuard>
);

export const MainTabNavigator: React.FC = () => {
  const { t } = useTranslation();
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 900;

  return (
    <>
    <UnreadBadgeSync />
    <Tab.Navigator
      tabBar={(props) => (isDesktop ? <DesktopSidebar {...props} /> : <AdaptiveDockBar {...props} />)}
      screenOptions={{
        headerShown: false,
        tabBarPosition: isDesktop ? 'left' : 'bottom',
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeRoute}
        options={{
          tabBarLabel: t('nav.home'),
          tabBarIcon: ({ color, size }) => <AppIcon name="Home" color={color} size={size} />,
        }}
      />

      <Tab.Screen
        name="CompareTab"
        component={CompareRoute}
        options={{
          tabBarLabel: t('nav.compare'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="BarChart2" color={color} size={size} />
          ),
        }}
      />

      <Tab.Screen
        name="TrendsTab"
        component={TrendsRoute}
        options={{
          tabBarLabel: t('nav.trends'),
          tabBarIcon: ({ color, size }) => (
            <AppIcon name="TrendingUp" color={color} size={size} />
          ),
        }}
      />

      <Tab.Screen
        name="AlertsTab"
        options={{
          tabBarLabel: t('nav.alerts'),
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
          tabBarLabel: t('nav.tasks'),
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
        name="TeamsTab"
        options={{
          tabBarLabel: t('nav.teams'),
          tabBarIcon: ({ color, size }) => <AppIcon name="UsersRound" color={color} size={size} />,
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="TeamsTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <TeamsNavigator />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="ProjectsTab"
        options={{
          tabBarLabel: t('nav.projects'),
          tabBarIcon: ({ color, size }) => <AppIcon name="FolderKanban" color={color} size={size} />,
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="ProjectsTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <ProjectsNavigator />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="PeopleTab"
        options={{
          tabBarLabel: t('nav.people'),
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
          tabBarLabel: t('nav.attendance'),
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
        name="MastersTab"
        options={{
          tabBarLabel: t('nav.masters'),
          tabBarIcon: ({ color, size }) => <AppIcon name="SlidersHorizontal" color={color} size={size} />,
        }}
      >
        {(props) => (
          <RouteGuard
            routeName="MastersTab"
            onGoHome={() => props.navigation.navigate('HomeTab', { screen: 'Home' })}
          >
            <MastersNavigator />
          </RouteGuard>
        )}
      </Tab.Screen>

      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{
          tabBarLabel: t('nav.profile'),
          tabBarIcon: ({ color, size }) => <AppIcon name="User" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
    </>
  );
};
