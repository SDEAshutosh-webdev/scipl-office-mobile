import { NavigatorScreenParams } from '@react-navigation/native';

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  AppLock: undefined;
  Main: NavigatorScreenParams<MainTabParamList>;
};

export type AuthStackParamList = {
  Login: undefined;
  WorkspaceSelect: undefined;
};

export type HomeStackParamList = {
  Home: undefined;
  DivisionDetail: { divisionId: string };
  TaskDetail: { taskId: string };
  AssignTask: { recipientId?: string; divisionId?: string };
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
  TaskList: { initialTab?: 'all' | 'assignedByMe' | 'assignedToMe' };
  TaskDetail: { taskId: string };
  AssignTask: { recipientId?: string; divisionId?: string };
  BulkAssign: undefined;
  RecurringAssign: undefined;
};

export type PeopleStackParamList = {
  EmployeeDirectory: undefined;
  EmployeeDetail: { employeeId: string };
  TeamDetail: { teamId: string };
  AssignTask: { recipientId?: string; divisionId?: string };
};

export type AttendanceStackParamList = {
  Attendance: { period?: string; divisionId?: string };
};

export type ProfileStackParamList = {
  ProfileSettings: undefined;
  WorkspaceSelect: undefined;
  ComponentPlayground: undefined;
  AdminMatrix: undefined;
  AuditLog: undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  TasksTab: NavigatorScreenParams<TasksStackParamList>;
  PeopleTab?: NavigatorScreenParams<PeopleStackParamList>;
  AttendanceTab: NavigatorScreenParams<AttendanceStackParamList>;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList>;
};
