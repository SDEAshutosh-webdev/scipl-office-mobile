import { NavigatorScreenParams } from '@react-navigation/native';
import { TaskStatus } from '@/contracts/models';

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  AppLock: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
};

export type AuthStackParamList = {
  Login: undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  DivisionDetail: { divisionId: string };
  TaskDetail: { taskId: string };
  AssignTask: { recipientId?: string; divisionId?: string; teamId?: string; projectId?: string };
  BulkAssign: undefined;
  RecurringAssign: undefined;
  NotificationInbox: undefined;
  EmployeeDirectory: undefined;
  EmployeeDetail: { employeeId: string };
  TeamList: undefined;
  TeamDetail: { teamId: string };
  ProjectList: undefined;
  ProjectDetail: { projectId: string };
};

export type TasksStackParamList = {
  TaskList: {
    initialTab?: 'all' | 'assignedByMe' | 'assignedToMe' | 'reviewQueue';
    statusFilter?: TaskStatus | 'open' | 'all';
    divisionId?: string | null;
    period?: string;
  };
  TaskDetail: { taskId: string };
  AssignTask: { recipientId?: string; divisionId?: string; teamId?: string; projectId?: string };
  BulkAssign: undefined;
  RecurringAssign: undefined;
};

export type PeopleStackParamList = {
  EmployeeDirectory: undefined;
  EmployeeDetail: { employeeId: string };
  TeamDetail: { teamId: string };
  AssignTask: { recipientId?: string; divisionId?: string; teamId?: string; projectId?: string };
};

export type AttendanceStackParamList = {
  Attendance: {
    period?: string;
    divisionId?: string | null;
    statusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
  };
};

export type ProfileStackParamList = {
  ProfileSettings: undefined;
  ComponentPlayground: undefined;
  AdminMatrix: undefined;
  AuditLog: undefined;
  OrgManagement: undefined;
  EmployeeManagement: undefined;
  RoleManagement: undefined;
  DelegationManagement: undefined;
  MastersHub: undefined;
  DivisionMaster: undefined;
  DepartmentMaster: undefined;
  MunicipalCorporationMaster: undefined;
  RoleMaster: undefined;
  ScreenMaster: undefined;
  RoleScreenPermissions: { roleId?: number } | undefined;
  WorkStatusMaster: undefined;
  WorkItemTypeMaster: undefined;
  WorkPriorityMaster: undefined;
  WorkSeverityMaster: undefined;
  WorkDependencyTypeMaster: undefined;
  WorkHistoryChangeTypeMaster: undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  CompareTab?: undefined;
  TrendsTab?: undefined;
  AlertsTab?: undefined;
  TasksTab: NavigatorScreenParams<TasksStackParamList>;
  PeopleTab?: NavigatorScreenParams<PeopleStackParamList>;
  AttendanceTab: NavigatorScreenParams<AttendanceStackParamList>;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList>;
};
