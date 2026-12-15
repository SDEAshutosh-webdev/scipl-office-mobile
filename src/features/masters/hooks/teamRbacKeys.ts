import { queryKeys } from '@/core/query/keys';

export const teamRbacKeys = {
  teamMemberRoles: (organisationId: string) =>
    [...queryKeys.all(organisationId), 'teamMemberRoles'] as const,

  teamMemberRoleList: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    params?: Record<string, unknown>
  ) =>
    [
      ...teamRbacKeys.teamMemberRoles(organisationId),
      'list',
      userId || 'anon',
      `perm:${permissionGeneration}`,
      params || {},
    ] as const,

  taskRbac: (organisationId: string) =>
    [...queryKeys.all(organisationId), 'taskRbac'] as const,

  taskRbacMatrix: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number
  ) =>
    [
      ...teamRbacKeys.taskRbac(organisationId),
      'matrix',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  taskRbacSubScreens: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number
  ) =>
    [
      ...teamRbacKeys.taskRbac(organisationId),
      'subscreens',
      userId || 'anon',
      `perm:${permissionGeneration}`,
    ] as const,

  taskRbacEffective: (
    organisationId: string,
    userId: string | undefined,
    permissionGeneration: number,
    teamId?: number,
    targetUserId?: number
  ) =>
    [
      ...teamRbacKeys.taskRbac(organisationId),
      'effective',
      userId || 'anon',
      `perm:${permissionGeneration}`,
      { teamId: teamId ?? 'all', targetUserId: targetUserId ?? 'self' },
    ] as const,
};
