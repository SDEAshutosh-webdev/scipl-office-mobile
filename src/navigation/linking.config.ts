import { LinkingOptions } from '@react-navigation/native';
import { RootStackParamList } from './navigation.types';

export const linkingConfig: LinkingOptions<RootStackParamList> = {
  prefixes: ['sciploffice://', 'https://office.scipl.com'],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          WorkspaceSelect: 'workspace-select',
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
            },
          },
        },
      },
    },
  },
};
