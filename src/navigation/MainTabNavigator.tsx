import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from './navigation.types';
import { HomeNavigator } from './HomeNavigator';
import { TaskNavigator } from './TaskNavigator';
import { PeopleNavigator } from './PeopleNavigator';
import { ProfileNavigator } from './ProfileNavigator';
import { AttendanceScreen } from '@/features/attendance/screens/AttendanceScreen';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { useSessionStore } from '@/engines/session/session.service';

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const { theme } = useAppTheme();
  const canReadEmployees = useSessionStore((s) => s.canSee('employees.read'));

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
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
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <AppIcon name="Home" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="TasksTab"
        component={TaskNavigator}
        options={{
          tabBarLabel: 'Tasks',
          tabBarIcon: ({ color, size }) => <AppIcon name="CheckSquare" color={color} size={size} />,
        }}
      />
      {canReadEmployees && (
        <Tab.Screen
          name="PeopleTab"
          component={PeopleNavigator}
          options={{
            tabBarLabel: 'People',
            tabBarIcon: ({ color, size }) => <AppIcon name="Users" color={color} size={size} />,
          }}
        />
      )}
      <Tab.Screen
        name="AttendanceTab"
        component={AttendanceScreen}
        options={{
          tabBarLabel: 'Attendance',
          tabBarIcon: ({ color, size }) => <AppIcon name="Calendar" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileNavigator}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <AppIcon name="User" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
};
