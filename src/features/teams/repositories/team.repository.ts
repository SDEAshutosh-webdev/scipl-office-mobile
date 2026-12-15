import { z } from 'zod';
import { apiClient } from '@/core/api/client';
import {
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import {
  assignableUserDtoSchema,
  teamDtoSchema,
  teamMemberDtoSchema,
  type AssignableUserDto,
  type AssignableUserQueryParams,
  type AssignTeamMemberDto,
  type CreateTeamDto,
  type TeamDto,
  type TeamMemberDto,
  type TeamQueryParams,
  type UpdateMemberRoleDto,
  type UpdateTeamDto,
} from '@/contracts/teams';

export function buildTeamQueryParams(params: TeamQueryParams = {}): Record<string, unknown> {
  const base = buildMasterQueryParams(params);
  if (params.divisionId !== undefined) {
    base.divisionId = params.divisionId;
  }
  if (params.status && params.status !== 'ALL') {
    base.status = params.status;
  }
  if (params.leadUserId !== undefined) {
    base.leadUserId = params.leadUserId;
  }
  if (params.userId !== undefined) {
    base.userId = params.userId;
  }
  return base;
}

export class TeamRepository {
  public async listTeams(
    params: TeamQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<TeamDto>> {
    const raw = await apiClient.get<unknown>('/api/Teams', {
      params: buildTeamQueryParams(params),
      signal,
    });
    const paged = unwrapPagedResult<TeamDto>(raw);
    return {
      ...paged,
      items: z.array(teamDtoSchema).parse(paged.items),
    };
  }

  public async getMyTeams(signal?: AbortSignal): Promise<TeamDto[]> {
    const raw = await apiClient.get<unknown>('/api/Teams/my-teams', { signal });
    const data = unwrapApiResponse<unknown[]>(raw);
    return z.array(teamDtoSchema).parse(data);
  }

  public async getTeamById(id: number, signal?: AbortSignal): Promise<TeamDto> {
    const raw = await apiClient.get<unknown>(`/api/Teams/${id}`, { signal });
    return teamDtoSchema.parse(unwrapApiResponse<TeamDto>(raw));
  }

  public async createTeam(dto: CreateTeamDto): Promise<TeamDto> {
    const raw = await apiClient.post<unknown>('/api/Teams', dto);
    return teamDtoSchema.parse(unwrapApiResponse<TeamDto>(raw));
  }

  public async updateTeam(id: number, dto: UpdateTeamDto): Promise<TeamDto> {
    const raw = await apiClient.put<unknown>(`/api/Teams/${id}`, dto);
    return teamDtoSchema.parse(unwrapApiResponse<TeamDto>(raw));
  }

  public async deleteTeam(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/Teams/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  public async getTeamMembers(
    teamId: number,
    signal?: AbortSignal
  ): Promise<TeamMemberDto[]> {
    const raw = await apiClient.get<unknown>(`/api/Teams/${teamId}/members`, { signal });
    const data = unwrapApiResponse<unknown[]>(raw);
    return z.array(teamMemberDtoSchema).parse(data);
  }

  public async addTeamMember(
    teamId: number,
    dto: AssignTeamMemberDto
  ): Promise<TeamMemberDto> {
    const raw = await apiClient.post<unknown>(`/api/Teams/${teamId}/members`, dto);
    return teamMemberDtoSchema.parse(unwrapApiResponse<TeamMemberDto>(raw));
  }

  public async updateTeamMemberRole(
    teamId: number,
    userId: number,
    dto: UpdateMemberRoleDto
  ): Promise<TeamMemberDto> {
    const raw = await apiClient.put<unknown>(
      `/api/Teams/${teamId}/members/${userId}`,
      dto
    );
    return teamMemberDtoSchema.parse(unwrapApiResponse<TeamMemberDto>(raw));
  }

  public async removeTeamMember(teamId: number, userId: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(
      `/api/Teams/${teamId}/members/${userId}`
    );
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  public async getAssignableUsers(
    params: AssignableUserQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<AssignableUserDto>> {
    const query: Record<string, unknown> = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    };
    if (params.search && params.search.trim().length > 0) {
      query.search = params.search.trim();
    }
    if (params.divisionId !== undefined) {
      query.divisionId = params.divisionId;
    }

    const raw = await apiClient.get<unknown>('/api/Users/assignable', {
      params: query,
      signal,
    });
    const paged = unwrapPagedResult<AssignableUserDto>(raw);
    return {
      ...paged,
      items: z.array(assignableUserDtoSchema).parse(paged.items),
    };
  }
}

export const teamRepository = new TeamRepository();
