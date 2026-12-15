import React from 'react';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProfileStackParamList } from './navigation.types';
import { ProfileSettingsScreen } from '@/features/profile/screens/ProfileSettingsScreen';
import { ComponentPlaygroundScreen } from '@/design-system/playground/ComponentPlaygroundScreen';
import { AdminMatrixScreen } from '@/features/administration/screens/AdminMatrixScreen';
import { AuditLogScreen } from '@/features/administration/screens/AuditLogScreen';
import { OrgManagementScreen } from '@/features/administration/screens/OrgManagementScreen';
import { EmployeeManagementScreen } from '@/features/administration/screens/EmployeeManagementScreen';
import { RoleManagementScreen } from '@/features/administration/screens/RoleManagementScreen';
import { DelegationManagementScreen } from '@/features/administration/screens/DelegationManagementScreen';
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
import { RouteGuard } from './RouteGuard';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export const ProfileNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="ProfileSettings">
        {(props: NativeStackScreenProps<ProfileStackParamList, 'ProfileSettings'>) => (
          <ProfileSettingsScreen
            onOpenPlayground={
              __DEV__ ? () => props.navigation.navigate('ComponentPlayground') : undefined
            }
            onOpenMasters={() => props.navigation.navigate('MastersHub')}
          />
        )}
      </Stack.Screen>

      {__DEV__ && (
        <Stack.Screen name="ComponentPlayground" component={ComponentPlaygroundScreen} />
      )}
      <Stack.Screen name="AdminMatrix">
        {(props) => (
          <RouteGuard
            routeName="AdminMatrix"
            onGoHome={() => props.navigation.goBack()}
          >
            <AdminMatrixScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AuditLog">
        {(props) => (
          <RouteGuard
            routeName="AuditLog"
            onGoHome={() => props.navigation.goBack()}
          >
            <AuditLogScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="OrgManagement">
        {(props) => (
          <RouteGuard
            routeName="OrgManagement"
            onGoHome={() => props.navigation.goBack()}
          >
            <OrgManagementScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="EmployeeManagement">
        {(props) => (
          <RouteGuard
            routeName="EmployeeManagement"
            onGoHome={() => props.navigation.goBack()}
          >
            <EmployeeManagementScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="RoleManagement">
        {(props) => (
          <RouteGuard
            routeName="RoleManagement"
            onGoHome={() => props.navigation.goBack()}
          >
            <RoleManagementScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="DelegationManagement">
        {(props) => (
          <RouteGuard
            routeName="DelegationManagement"
            onGoHome={() => props.navigation.goBack()}
          >
            <DelegationManagementScreen />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="MastersHub">
        {(props) => (
          <RouteGuard
            routeName="MastersHub"
            onGoHome={() => props.navigation.goBack()}
          >
            <MastersHubScreen
              onBack={() => props.navigation.goBack()}
              onNavigateMaster={(route) => props.navigation.navigate(route)}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="DivisionMaster">
        {(props) => (
          <RouteGuard
            routeName="DivisionMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <DivisionMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="DepartmentMaster">
        {(props) => (
          <RouteGuard
            routeName="DepartmentMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <DepartmentMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="MunicipalCorporationMaster">
        {(props) => (
          <RouteGuard
            routeName="MunicipalCorporationMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <MunicipalCorporationMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="RoleMaster">
        {(props) => (
          <RouteGuard
            routeName="RoleMaster"
            onGoHome={() => props.navigation.goBack()}
          >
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
          <RouteGuard
            routeName="ScreenMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <ScreenMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="RoleScreenPermissions">
        {(props: NativeStackScreenProps<ProfileStackParamList, 'RoleScreenPermissions'>) => (
          <RouteGuard
            routeName="RoleScreenPermissions"
            onGoHome={() => props.navigation.goBack()}
          >
            <RoleScreenPermissionsScreen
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
          <RouteGuard
            routeName="WorkDependencyTypeMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <WorkDependencyTypeMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="WorkHistoryChangeTypeMaster">
        {(props) => (
          <RouteGuard
            routeName="WorkHistoryChangeTypeMaster"
            onGoHome={() => props.navigation.goBack()}
          >
            <WorkHistoryChangeTypeMasterScreen onBack={() => props.navigation.goBack()} />
          </RouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="TeamMemberRoleMaster">
        {(props) => (
          <RouteGuard
            routeName="TeamMemberRoleMaster"
            onGoHome={() => props.navigation.goBack()}
          >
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
        {(props: NativeStackScreenProps<ProfileStackParamList, 'TeamRolePermissions'>) => (
          <RouteGuard
            routeName="TeamRolePermissions"
            onGoHome={() => props.navigation.goBack()}
          >
            <TeamRolePermissionsScreen
              onBack={() => props.navigation.goBack()}
              initialRoleId={props.route.params?.roleId}
            />
          </RouteGuard>
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
};
