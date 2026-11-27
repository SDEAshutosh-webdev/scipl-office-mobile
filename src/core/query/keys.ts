export const queryKeys = {
  all: (workspaceId: string = '1') => ['workspace', workspaceId] as const,

  dashboard: (workspaceId: string) => [...queryKeys.all(workspaceId), 'dashboard'] as const,
  home: (workspaceId: string) => [...queryKeys.dashboard(workspaceId), 'home'] as const,

  tasks: (workspaceId: string) => [...queryKeys.all(workspaceId), 'tasks'] as const,
  taskList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.tasks(workspaceId), 'list', filters || {}] as const,
  taskDetail: (workspaceId: string, taskId: string) =>
    [...queryKeys.tasks(workspaceId), 'detail', taskId] as const,
  taskTimeline: (workspaceId: string, taskId: string) =>
    [...queryKeys.tasks(workspaceId), 'timeline', taskId] as const,
  taskComments: (workspaceId: string, taskId: string) =>
    [...queryKeys.tasks(workspaceId), 'comments', taskId] as const,

  divisions: (workspaceId: string) => [...queryKeys.all(workspaceId), 'divisions'] as const,
  divisionDetail: (workspaceId: string, divisionId: string) =>
    [...queryKeys.divisions(workspaceId), divisionId] as const,

  teams: (workspaceId: string) => [...queryKeys.all(workspaceId), 'teams'] as const,
  projects: (workspaceId: string) => [...queryKeys.all(workspaceId), 'projects'] as const,
  employees: (workspaceId: string) => [...queryKeys.all(workspaceId), 'employees'] as const,

  attendance: (workspaceId: string) => [...queryKeys.all(workspaceId), 'attendance'] as const,
  attendanceSummary: (workspaceId: string, period?: string) =>
    [...queryKeys.attendance(workspaceId), 'summary', period || 'today'] as const,
  attendanceRecords: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.attendance(workspaceId), 'records', filters || {}] as const,

  notifications: (workspaceId: string) => [...queryKeys.all(workspaceId), 'notifications'] as const,
  notificationList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.notifications(workspaceId), 'list', filters || {}] as const,
  notificationUnreadCount: (workspaceId: string) =>
    [...queryKeys.notifications(workspaceId), 'unreadCount'] as const,

  workspaces: () => ['workspaces'] as const,
};
