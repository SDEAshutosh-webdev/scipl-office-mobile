export const queryKeys = {
  all: (workspaceId: string = '1') => ['workspace', workspaceId] as const,

  dashboard: (workspaceId: string, userId?: string, permissionGeneration: number = 0) =>
    [...queryKeys.all(workspaceId), 'dashboard', userId || 'anon', `perm:${permissionGeneration}`] as const,
  home: (
    workspaceId: string,
    period: string = 'today',
    userId?: string,
    permissionGeneration: number = 0,
    divisionId?: string | null
  ) =>
    [
      ...queryKeys.dashboard(workspaceId, userId, permissionGeneration),
      'home',
      { period, divisionId: divisionId ?? 'all' },
    ] as const,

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
  divisionDetail: (workspaceId: string, divisionId: string, period: string = 'today') =>
    [...queryKeys.divisions(workspaceId), divisionId, period] as const,

  teams: (workspaceId: string) => [...queryKeys.all(workspaceId), 'teams'] as const,
  teamList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.teams(workspaceId), 'list', filters || {}] as const,
  teamDetail: (workspaceId: string, teamId: string) =>
    [...queryKeys.teams(workspaceId), 'detail', teamId] as const,

  projects: (workspaceId: string) => [...queryKeys.all(workspaceId), 'projects'] as const,
  projectList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.projects(workspaceId), 'list', filters || {}] as const,
  projectDetail: (workspaceId: string, projectId: string) =>
    [...queryKeys.projects(workspaceId), 'detail', projectId] as const,

  employees: (workspaceId: string) => [...queryKeys.all(workspaceId), 'employees'] as const,
  employeeList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.employees(workspaceId), 'list', filters || {}] as const,
  employeeDetail: (workspaceId: string, employeeId: string) =>
    [...queryKeys.employees(workspaceId), 'detail', employeeId] as const,

  attendance: (workspaceId: string) => [...queryKeys.all(workspaceId), 'attendance'] as const,
  attendanceSummary: (workspaceId: string, period?: string) =>
    [...queryKeys.attendance(workspaceId), 'summary', period || 'today'] as const,
  attendanceRecords: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.attendance(workspaceId), 'records', filters || {}] as const,

  admin: (workspaceId: string) => [...queryKeys.all(workspaceId), 'admin'] as const,
  adminAuditLogs: (workspaceId: string) => [...queryKeys.admin(workspaceId), 'audit-logs'] as const,
  adminDelegations: (workspaceId: string) => [...queryKeys.admin(workspaceId), 'delegations'] as const,
  adminCapabilityMatrix: (workspaceId: string) =>
    [...queryKeys.admin(workspaceId), 'capability-matrix'] as const,

  notifications: (workspaceId: string) => [...queryKeys.all(workspaceId), 'notifications'] as const,
  notificationList: (workspaceId: string, filters?: Record<string, any>) =>
    [...queryKeys.notifications(workspaceId), 'list', filters || {}] as const,
  notificationUnreadCount: (workspaceId: string) =>
    [...queryKeys.notifications(workspaceId), 'unreadCount'] as const,

  workspaces: (userId?: string) => ['workspaces', userId || 'anon'] as const,
};
