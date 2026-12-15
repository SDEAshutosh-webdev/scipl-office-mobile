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
  TeamMemberRoleMaster: undefined;
  TeamRolePermissions: { roleId?: number } | undefined;
  WorkStatusMaster: undefined;
  WorkItemTypeMaster: undefined;
  WorkPriorityMaster: undefined;
  WorkSeverityMaster: undefined;
  WorkDependencyTypeMaster: undefined;
  WorkHistoryChangeTypeMaster: undefined;
};

export type TeamsStackParamList = {
  TeamList: undefined;
  TeamDetail: { teamId: string };
  AssignTask: { recipientId?: string; divisionId?: string; teamId?: string; projectId?: string };
  TaskDetail: { taskId: string };
};

export type ProjectsStackParamList = {
  ProjectList: undefined;
  ProjectDetail: { projectId: string };
  AssignTask: { recipientId?: string; divisionId?: string; teamId?: string; projectId?: string };
  TaskDetail: { taskId: string };
};

export type MastersStackParamList = {
  MastersHub: undefined;
  DivisionMaster: undefined;
  DepartmentMaster: undefined;
  MunicipalCorporationMaster: undefined;
  RoleMaster: undefined;
  ScreenMaster: undefined;
  RoleScreenPermissions: { roleId?: number } | undefined;
  TeamMemberRoleMaster: undefined;
  TeamRolePermissions: { roleId?: number } | undefined;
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
  TeamsTab?: NavigatorScreenParams<TeamsStackParamList>;
  ProjectsTab?: NavigatorScreenParams<ProjectsStackParamList>;
  PeopleTab?: NavigatorScreenParams<PeopleStackParamList>;
  AttendanceTab: NavigatorScreenParams<AttendanceStackParamList>;
  MastersTab?: NavigatorScreenParams<MastersStackParamList>;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList>;
};
