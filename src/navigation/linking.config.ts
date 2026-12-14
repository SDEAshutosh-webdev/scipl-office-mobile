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
              TeamDetail: 'teams/:teamId',
            },
          },
          ProfileTab: {
            screens: {
              ProfileSettings: 'profile',
              ComponentPlayground: 'playground',
              AdminMatrix: 'admin/matrix',
              AuditLog: 'admin/audit',
              MastersHub: 'masters',
              DivisionMaster: 'masters/divisions',
              DepartmentMaster: 'masters/departments',
              MunicipalCorporationMaster: 'masters/municipal-corporations',
            },
          },
        },
      },
    },
  },
};
