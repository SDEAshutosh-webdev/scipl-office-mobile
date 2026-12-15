import { LinkingOptions } from '@react-navigation/native';
import { appConfig } from '@/core/config';
import { RootStackParamList } from './navigation.types';

export const linkingConfig: LinkingOptions<RootStackParamList> = {
  prefixes: [appConfig.deepLinkScheme, appConfig.webOrigin].filter(Boolean),
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
        },
      },
      AppLock: 'locked',
      Main: {
        screens: {
          HomeTab: {
            screens: {
              Home: 'home',
              DivisionDetail: 'division/:divisionId',
              TaskDetail: 'task/:taskId',
              NotificationInbox: 'notifications',
            },
          },
          TasksTab: {
            screens: {
              TaskList: 'tasks',
              TaskDetail: 'tasks/:taskId',
              AssignTask: 'tasks/assign',
              BulkAssign: 'tasks/bulk-assign',
              RecurringAssign: 'tasks/recurring-assign',
            },
          },
          AttendanceTab: {
            screens: {
              Attendance: 'attendance',
            },
          },
          PeopleTab: {
            screens: {
              EmployeeDirectory: 'people',
              EmployeeDetail: 'people/:employeeId',
            },
          },
          TeamsTab: {
            screens: {
              TeamList: 'teams',
              TeamDetail: 'teams/:teamId',
            },
          },
          ProjectsTab: {
            screens: {
              ProjectList: 'projects',
              ProjectDetail: 'projects/:projectId',
            },
          },
          MastersTab: {
            initialRouteName: 'MastersHub',
            screens: {
              MastersHub: 'masters',
              DivisionMaster: 'masters/divisions',
              DepartmentMaster: 'masters/departments',
              MunicipalCorporationMaster: 'masters/municipal-corporations',
              RoleMaster: 'masters/roles',
              ScreenMaster: 'masters/screens',
              RoleScreenPermissions: 'masters/permissions',
              TeamMemberRoleMaster: 'masters/team-roles',
              TeamRolePermissions: 'masters/team-permissions',
              WorkStatusMaster: 'masters/work-statuses',
              WorkItemTypeMaster: 'masters/work-item-types',
              WorkPriorityMaster: 'masters/work-priorities',
              WorkSeverityMaster: 'masters/work-severities',
              WorkDependencyTypeMaster: 'masters/work-dependency-types',
              WorkHistoryChangeTypeMaster: 'masters/work-history-change-types',
            },
          },
          ProfileTab: {
            screens: {
              ProfileSettings: 'profile',
              ComponentPlayground: 'playground',
              AdminMatrix: 'admin/matrix',
              AuditLog: 'admin/audit',
            },
          },
        },
      },
    },
  },
};
