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
};

export type TasksStackParamList = {
  TaskList: { initialTab?: 'all' | 'assignedByMe' | 'assignedToMe' };
  TaskDetail: { taskId: string };
  AssignTask: { recipientId?: string; divisionId?: string };
  BulkAssign: undefined;
  RecurringAssign: undefined;
};

export type AttendanceStackParamList = {
  Attendance: { period?: string; divisionId?: string };
};

export type ProfileStackParamList = {
  ProfileSettings: undefined;
  WorkspaceSelect: undefined;
  ComponentPlayground: undefined;
};

export type MainTabParamList = {
  HomeTab: NavigatorScreenParams<HomeStackParamList>;
  TasksTab: NavigatorScreenParams<TasksStackParamList>;
  AttendanceTab: NavigatorScreenParams<AttendanceStackParamList>;
  ProfileTab: NavigatorScreenParams<ProfileStackParamList>;
};
