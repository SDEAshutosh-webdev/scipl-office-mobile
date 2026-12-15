import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  DepartmentMasterScreen,
  DivisionMasterScreen,
  MastersHubScreen,
  MunicipalCorporationMasterScreen,
  RoleMasterScreen,
  RoleScreenPermissionsScreen,
  ScreenMasterScreen,
  TeamMemberRoleMasterScreen,
  TeamRolePermissionsScreen,
  WorkDependencyTypeMasterScreen,
  WorkHistoryChangeTypeMasterScreen,
  WorkItemTypeMasterScreen,
  WorkPriorityMasterScreen,
  WorkSeverityMasterScreen,
  WorkStatusMasterScreen,
} from '@/features/masters';
import type { MastersStackParamList } from './navigation.types';
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<MastersStackParamList>();

export const MastersNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="MastersHub">
        {(props) => (
          <RouteGuard
            routeName="MastersHub"
            onGoHome={() => props.navigation.getParent()?.navigate('HomeTab', { screen: 'Home' })}
          >
            <MastersHubScreen
              onBack={() => props.navigation.getParent()?.navigate('HomeTab', { screen: 'Home' })}
              onNavigateMaster={(route) => props.navigation.navigate(route)}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="DivisionMaster">
        {(props) => (
          <RouteGuard routeName="DivisionMaster" onGoHome={() => props.navigation.goBack()}>
            <DivisionMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="DepartmentMaster">
        {(props) => (
          <RouteGuard routeName="DepartmentMaster" onGoHome={() => props.navigation.goBack()}>
            <DepartmentMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="MunicipalCorporationMaster">
        {(props) => (
          <RouteGuard routeName="MunicipalCorporationMaster" onGoHome={() => props.navigation.goBack()}>
            <MunicipalCorporationMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="RoleMaster">
        {(props) => (
          <RouteGuard routeName="RoleMaster" onGoHome={() => props.navigation.goBack()}>
            <RoleMasterScreen
              onBack={() => props.navigation.goBack()}
              onOpenRolePermissions={(roleId) =>
                props.navigation.navigate('RoleScreenPermissions', { roleId })
              }
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="ScreenMaster">
        {(props) => (
          <RouteGuard routeName="ScreenMaster" onGoHome={() => props.navigation.goBack()}>
            <ScreenMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="RoleScreenPermissions">
        {(props: NativeStackScreenProps<MastersStackParamList, 'RoleScreenPermissions'>) => (
          <RouteGuard routeName="RoleScreenPermissions" onGoHome={() => props.navigation.goBack()}>
            <RoleScreenPermissionsScreen
              onBack={() => props.navigation.goBack()}
              initialRoleId={props.route.params?.roleId}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="TeamMemberRoleMaster">
        {(props) => (
          <RouteGuard routeName="TeamMemberRoleMaster" onGoHome={() => props.navigation.goBack()}>
            <TeamMemberRoleMasterScreen
              onBack={() => props.navigation.goBack()}
              onOpenRolePermissions={(roleId) =>
                props.navigation.navigate('TeamRolePermissions', { roleId })
              }
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="TeamRolePermissions">
        {(props: NativeStackScreenProps<MastersStackParamList, 'TeamRolePermissions'>) => (
          <RouteGuard routeName="TeamRolePermissions" onGoHome={() => props.navigation.goBack()}>
            <TeamRolePermissionsScreen
              onBack={() => props.navigation.goBack()}
              initialRoleId={props.route.params?.roleId}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkStatusMaster">
        {(props) => (
          <RouteGuard routeName="WorkStatusMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkStatusMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkItemTypeMaster">
        {(props) => (
          <RouteGuard routeName="WorkItemTypeMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkItemTypeMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkPriorityMaster">
        {(props) => (
          <RouteGuard routeName="WorkPriorityMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkPriorityMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkSeverityMaster">
        {(props) => (
          <RouteGuard routeName="WorkSeverityMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkSeverityMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkDependencyTypeMaster">
        {(props) => (
          <RouteGuard routeName="WorkDependencyTypeMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkDependencyTypeMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkHistoryChangeTypeMaster">
        {(props) => (
          <RouteGuard routeName="WorkHistoryChangeTypeMaster" onGoHome={() => props.navigation.goBack()}>
            <WorkHistoryChangeTypeMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
