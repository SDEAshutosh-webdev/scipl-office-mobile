import { queryKeys } from '@/core/query/keys';

export const teamProjectKeys = {
  teamsRoot: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.teams(organisationId),
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  teamList: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    filters?: Record<string, unknown>
  ) =>
    [
      ...teamProjectKeys.teamsRoot(organisationId, userId, permissionGeneration),
      'list',
      filters || {},
    ] as const,
  myTeams: (
    organisationId: string,
    userId: string,
    permissionGeneration: number
  ) =>
    [
      ...teamProjectKeys.teamsRoot(organisationId, userId, permissionGeneration),
      'my-teams',
    ] as const,
  teamDetail: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    teamId: string
  ) =>
    [
      ...teamProjectKeys.teamsRoot(organisationId, userId, permissionGeneration),
      'detail',
      teamId,
    ] as const,
  teamMembers: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    teamId: string
  ) =>
    [
      ...teamProjectKeys.teamsRoot(organisationId, userId, permissionGeneration),
      'members',
      teamId,
    ] as const,
  assignableUsers: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    filters?: Record<string, unknown>
  ) =>
    [
      ...queryKeys.all(organisationId),
      'assignable-users',
      userId || 'anon',
      `perm:${permissionGeneration}`,
      filters || {},
    ] as const,
  eligibleMemberRoles: (
    organisationId: string,
    userId: string,
    permissionGeneration: number
  ) =>
    [
      ...teamProjectKeys.teamsRoot(organisationId, userId, permissionGeneration),
      'eligible-member-roles',
    ] as const,
  projectsRoot: (
    organisationId: string,
    userId?: string,
    permissionGeneration: number = 0
  ) =>
    [
      ...queryKeys.projects(organisationId),
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,
  projectList: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    filters?: Record<string, unknown>
  ) =>
    [
      ...teamProjectKeys.projectsRoot(organisationId, userId, permissionGeneration),
      'list',
      filters || {},
    ] as const,
  projectDetail: (
    organisationId: string,
    userId: string,
    permissionGeneration: number,
    projectId: string
  ) =>
    [
      ...teamProjectKeys.projectsRoot(organisationId, userId, permissionGeneration),
      'detail',
      projectId,
    ] as const,
  projectStatuses: (
    organisationId: string,
    userId: string,
    permissionGeneration: number
  ) =>
    [
      ...teamProjectKeys.projectsRoot(organisationId, userId, permissionGeneration),
      'project-statuses',
    ] as const,
};
