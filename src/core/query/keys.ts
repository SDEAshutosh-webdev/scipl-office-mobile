export const queryKeys = {
  all: (organisationId: string = 'org-scipl') => ['org', organisationId] as const,

  dashboard: (organisationId: string, userId?: string, permissionGeneration: number = 0) =>
    [
      ...queryKeys.all(organisationId),
      'dashboard',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  home: (
    organisationId: string,
    period: string = 'today',
    userId?: string,
    permissionGeneration: number = 0,
    divisionId?: string | null,
    departmentId?: string | null,
    teamId?: string | null,
    projectId?: string | null
  ) =>
    [
      ...queryKeys.dashboard(organisationId, userId, permissionGeneration),
      'home',
      {
        period,
        divisionId: divisionId ?? 'all',
        departmentId: departmentId ?? 'all',
        teamId: teamId ?? 'all',
        projectId: projectId ?? 'all',
      },
    ] as const,

  tasks: (organisationId: string) => [...queryKeys.all(organisationId), 'tasks'] as const,
  taskList: (organisationId: string, filters?: Record<string, any>) =>
    [...queryKeys.tasks(organisationId), 'list', filters || {}] as const,
  taskDetailPrefix: (organisationId: string, taskId: string) =>
    [...queryKeys.tasks(organisationId), 'detail', taskId] as const,
  taskTimelinePrefix: (organisationId: string, taskId: string) =>
    [...queryKeys.tasks(organisationId), 'timeline', taskId] as const,
  taskCommentsPrefix: (organisationId: string, taskId: string) =>
    [...queryKeys.tasks(organisationId), 'comments', taskId] as const,
  taskDetail: (
    organisationId: string,
    taskId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.tasks(organisationId),
      'detail',
      taskId,
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  taskTimeline: (
    organisationId: string,
    taskId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.tasks(organisationId),
      'timeline',
      taskId,
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  taskComments: (
    organisationId: string,
    taskId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.tasks(organisationId),
      'comments',
      taskId,
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  divisions: (organisationId: string) => [...queryKeys.all(organisationId), 'divisions'] as const,
  divisionDetail: (organisationId: string, divisionId: string, period: string = 'today') =>
    [...queryKeys.divisions(organisationId), divisionId, period] as const,

  teams: (organisationId: string) => [...queryKeys.all(organisationId), 'teams'] as const,
  teamList: (organisationId: string, filters?: Record<string, any>) =>
    [...queryKeys.teams(organisationId), 'list', filters || {}] as const,
  teamDetail: (organisationId: string, teamId: string) =>
    [...queryKeys.teams(organisationId), 'detail', teamId] as const,

  projects: (organisationId: string) => [...queryKeys.all(organisationId), 'projects'] as const,
  projectList: (organisationId: string, filters?: Record<string, any>) =>
    [...queryKeys.projects(organisationId), 'list', filters || {}] as const,
  projectDetail: (organisationId: string, projectId: string) =>
    [...queryKeys.projects(organisationId), 'detail', projectId] as const,

  employees: (organisationId: string) => [...queryKeys.all(organisationId), 'employees'] as const,
  employeeList: (organisationId: string, filters?: Record<string, any>) =>
    [...queryKeys.employees(organisationId), 'list', filters || {}] as const,
  employeeDetail: (
    organisationId: string,
    employeeId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.employees(organisationId),
      'detail',
      employeeId,
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  attendance: (organisationId: string) => [...queryKeys.all(organisationId), 'attendance'] as const,
  attendanceSummary: (
    organisationId: string,
    period?: string,
    filters?: Record<string, any>,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.attendance(organisationId),
      'summary',
      period || 'today',
      filters || {},
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  attendanceRecords: (
    organisationId: string,
    filters?: Record<string, any>,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.attendance(organisationId),
      'records',
      filters || {},
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  admin: (organisationId: string) => [...queryKeys.all(organisationId), 'admin'] as const,
  adminAuditLogs: (organisationId: string) =>
    [...queryKeys.admin(organisationId), 'audit-logs'] as const,
  adminDelegations: (organisationId: string) =>
    [...queryKeys.admin(organisationId), 'delegations'] as const,
  adminCapabilityMatrix: (organisationId: string) =>
    [...queryKeys.admin(organisationId), 'capability-matrix'] as const,

  notifications: (organisationId: string) =>
    [...queryKeys.all(organisationId), 'notifications'] as const,
  notificationList: (
    organisationId: string,
    filters?: Record<string, any>,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.notifications(organisationId),
      'list',
      filters || {},
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  notificationUnreadCount: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.notifications(organisationId),
      'unreadCount',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  finance: (organisationId: string, userId?: string, permissionGeneration: number = 0) =>
    [
      ...queryKeys.all(organisationId),
      'finance',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  financeSummary: (
    organisationId: string,
    scopeType: string,
    scopeId: string,
    period: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.finance(organisationId, userId, permissionGeneration),
      'summary',
      { scopeType, scopeId, period },
    ] as const,
  financeCompare: (
    organisationId: string,
    dimension: string,
    period: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.finance(organisationId, userId, permissionGeneration),
      'compare',
      { dimension, period },
    ] as const,
  financeTrends: (
    organisationId: string,
    scopeType: string,
    scopeId: string,
    period: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.finance(organisationId, userId, permissionGeneration),
      'trends',
      { scopeType, scopeId, period },
    ] as const,

  masters: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.all(organisationId),
      'masters',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  mastersList: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    masterType: 'divisions' | 'departments' | 'municipalCorporations',
    params?: Record<string, unknown>
  ) =>
    [
      ...queryKeys.masters(organisationId, userId, permissionGeneration),
      masterType,
      'list',
      params || {},
    ] as const,

  mastersLookup: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    masterType: 'divisions' | 'departments' | 'municipalCorporations',
    params?: Record<string, unknown>
  ) =>
    [
      ...queryKeys.masters(organisationId, userId, permissionGeneration),
      masterType,
      'lookup',
      params || {},
    ] as const,

  rbac: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.all(organisationId),
      'rbac',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  rbacList: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    entity: 'roles' | 'screens',
    params?: Record<string, unknown>
  ) =>
    [
      ...queryKeys.rbac(organisationId, userId, permissionGeneration),
      entity,
      'list',
      params || {},
    ] as const,

  rbacMatrix: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.rbac(organisationId, userId, permissionGeneration),
      'matrix',
    ] as const,

  rbacRolePermissions: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    roleId: number
  ) =>
    [
      ...queryKeys.rbac(organisationId, userId, permissionGeneration),
      'rolePermissions',
      roleId,
    ] as const,

  taskConfig: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.all(organisationId),
      'taskConfig',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  taskConfigList: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    entity:
      | 'workStatuses'
      | 'workItemTypes'
      | 'workPriorities'
      | 'workSeverities'
      | 'workDependencyTypes'
      | 'workHistoryChangeTypes',
    params?: Record<string, unknown>
  ) =>
    [
      ...queryKeys.taskConfig(organisationId, userId, permissionGeneration),
      entity,
      'list',
      params || {},
    ] as const,

  taskCatalogs: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.tasks(organisationId),
      'catalogs',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
};
