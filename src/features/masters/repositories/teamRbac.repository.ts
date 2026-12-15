import { z } from 'zod';
import { apiClient } from '@/core/api/client';
import {
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import {
  effectiveTaskPermissionsDtoSchema,
  squadRoleMasterDtoSchema,
  taskSubScreenMasterDtoSchema,
  teamMemberRoleDtoSchema,
  teamRolePermissionMatrixDtoSchema,
  type CreateTeamMemberRoleDto,
  type EffectiveTaskPermissionsDto,
  type SaveSquadRolePermissionsDto,
  type SquadRoleMasterDto,
  type TaskSubScreenMasterDto,
  type TeamMemberRoleDto,
  type TeamMemberRoleQueryParams,
  type TeamRolePermissionMatrixDto,
  type UpdateTeamMemberRoleDto,
  type UpdateTeamRolePermissionsDto,
} from '@/contracts/teamRbac';

export class TeamRbacRepository {
  // --------------------------------------------------------------------------
  // Team Member Roles (/api/TeamMemberRoles)
  // --------------------------------------------------------------------------

  public async listTeamMemberRoles(
    params: TeamMemberRoleQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<TeamMemberRoleDto>> {
    const raw = await apiClient.get<unknown>('/api/TeamMemberRoles', {
      params: buildMasterQueryParams(params),
      signal,
    });
    const paged = unwrapPagedResult<TeamMemberRoleDto>(raw);
    return {
      ...paged,
      items: z.array(teamMemberRoleDtoSchema).parse(paged.items),
    };
  }

  public async getTeamMemberRoleById(
    id: number,
    signal?: AbortSignal
  ): Promise<TeamMemberRoleDto> {
    const raw = await apiClient.get<unknown>(`/api/TeamMemberRoles/${id}`, {
      signal,
    });
    return teamMemberRoleDtoSchema.parse(unwrapApiResponse<TeamMemberRoleDto>(raw));
  }

  public async createTeamMemberRole(
    dto: CreateTeamMemberRoleDto
  ): Promise<TeamMemberRoleDto> {
    const raw = await apiClient.post<unknown>('/api/TeamMemberRoles', dto);
    return teamMemberRoleDtoSchema.parse(unwrapApiResponse<TeamMemberRoleDto>(raw));
  }

  public async updateTeamMemberRole(
    id: number,
    dto: UpdateTeamMemberRoleDto
  ): Promise<TeamMemberRoleDto> {
    const raw = await apiClient.put<unknown>(`/api/TeamMemberRoles/${id}`, dto);
    return teamMemberRoleDtoSchema.parse(unwrapApiResponse<TeamMemberRoleDto>(raw));
  }

  public async deleteTeamMemberRole(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/TeamMemberRoles/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  // --------------------------------------------------------------------------
  // Task Management RBAC (/api/task-rbac)
  // --------------------------------------------------------------------------

  public async getPermissionMatrix(
    signal?: AbortSignal
  ): Promise<TeamRolePermissionMatrixDto[]> {
    const raw = await apiClient.get<unknown>('/api/task-rbac/matrix', { signal });
    const data = unwrapApiResponse<unknown[]>(raw);
    return z.array(teamRolePermissionMatrixDtoSchema).parse(data);
  }

  public async getPermissionsByRoleId(
    roleId: number,
    signal?: AbortSignal
  ): Promise<TeamRolePermissionMatrixDto> {
    const raw = await apiClient.get<unknown>(`/api/task-rbac/roles/${roleId}`, {
      signal,
    });
    return teamRolePermissionMatrixDtoSchema.parse(
      unwrapApiResponse<TeamRolePermissionMatrixDto>(raw)
    );
  }

  public async getSquadRoles(
    signal?: AbortSignal
  ): Promise<SquadRoleMasterDto[]> {
    const raw = await apiClient.get<unknown>('/api/task-rbac/roles', { signal });
    const data = unwrapApiResponse<unknown[]>(raw);
    return z.array(squadRoleMasterDtoSchema).parse(data);
  }

  public async getSubScreens(
    signal?: AbortSignal
  ): Promise<TaskSubScreenMasterDto[]> {
    const raw = await apiClient.get<unknown>('/api/task-rbac/subscreens', {
      signal,
    });
    const data = unwrapApiResponse<unknown[]>(raw);
    return z.array(taskSubScreenMasterDtoSchema).parse(data);
  }

  public async updatePermissionsForRole(
    roleId: number,
    dto: UpdateTeamRolePermissionsDto
  ): Promise<TeamRolePermissionMatrixDto> {
    const raw = await apiClient.put<unknown>(`/api/task-rbac/roles/${roleId}`, dto);
    return teamRolePermissionMatrixDtoSchema.parse(
      unwrapApiResponse<TeamRolePermissionMatrixDto>(raw)
    );
  }

  public async updatePermissionsByRoleCode(
    squadRole: string,
    dto: SaveSquadRolePermissionsDto
  ): Promise<TeamRolePermissionMatrixDto> {
    const raw = await apiClient.put<unknown>(
      `/api/task-rbac/matrix/roles/${encodeURIComponent(squadRole)}`,
      dto
    );
    return teamRolePermissionMatrixDtoSchema.parse(
      unwrapApiResponse<TeamRolePermissionMatrixDto>(raw)
    );
  }

  public async getEffectivePermissions(
    params: { teamId?: number; userId?: number } = {},
    signal?: AbortSignal
  ): Promise<EffectiveTaskPermissionsDto> {
    const raw = await apiClient.get<unknown>('/api/task-rbac/effective', {
      params,
      signal,
    });
    return effectiveTaskPermissionsDtoSchema.parse(
      unwrapApiResponse<EffectiveTaskPermissionsDto>(raw)
    );
  }
}

export const teamRbacRepository = new TeamRbacRepository();
