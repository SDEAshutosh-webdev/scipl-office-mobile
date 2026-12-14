import { apiClient } from '@/core/api/client';
import {
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import {
  roleDtoSchema,
  rolePermissionMatrixDtoSchema,
  roleScreenPermissionDtoSchema,
  screenDtoSchema,
  type CreateRoleDto,
  type CreateScreenDto,
  type RoleDto,
  type RolePermissionMatrixDto,
  type RoleQueryParams,
  type RoleScreenPermissionDto,
  type ScreenDto,
  type ScreenQueryParams,
  type UpdateRoleDto,
  type UpdateRoleScreenPermissionsDto,
  type UpdateScreenDto,
  type UpdateSingleScreenPermissionDto,
} from '@/contracts/rbac';
import { z } from 'zod';

export class RbacRepository {
  // --------------------------------------------------------------------------
  // Roles (/api/Roles)
  // --------------------------------------------------------------------------

  public async listRoles(
    params: RoleQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<RoleDto>> {
    const raw = await apiClient.get<unknown>('/api/Roles', {
      params: buildMasterQueryParams(params, {
        roleTier: params.roleTier,
        isSystemRole: params.isSystemRole,
      }),
      signal,
    });
    const paged = unwrapPagedResult<RoleDto>(raw);
    return {
      ...paged,
      items: z.array(roleDtoSchema).parse(paged.items),
    };
  }

  public async getRoleById(id: number, signal?: AbortSignal): Promise<RoleDto> {
    const raw = await apiClient.get<unknown>(`/api/Roles/${id}`, { signal });
    return roleDtoSchema.parse(unwrapApiResponse<RoleDto>(raw));
  }

  public async createRole(dto: CreateRoleDto): Promise<RoleDto> {
    const raw = await apiClient.post<unknown>('/api/Roles', dto);
    return roleDtoSchema.parse(unwrapApiResponse<RoleDto>(raw));
  }

  public async updateRole(id: number, dto: UpdateRoleDto): Promise<RoleDto> {
    const raw = await apiClient.put<unknown>(`/api/Roles/${id}`, dto);
    return roleDtoSchema.parse(unwrapApiResponse<RoleDto>(raw));
  }

  public async deleteRole(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/Roles/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  // --------------------------------------------------------------------------
  // Screens (/api/Screens)
  // --------------------------------------------------------------------------

  public async listScreens(
    params: ScreenQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<ScreenDto>> {
    const raw = await apiClient.get<unknown>('/api/Screens', {
      params: buildMasterQueryParams(params, {
        module: params.module,
      }),
      signal,
    });
    const paged = unwrapPagedResult<ScreenDto>(raw);
    return {
      ...paged,
      items: z.array(screenDtoSchema).parse(paged.items),
    };
  }

  public async getScreenById(id: number, signal?: AbortSignal): Promise<ScreenDto> {
    const raw = await apiClient.get<unknown>(`/api/Screens/${id}`, { signal });
    return screenDtoSchema.parse(unwrapApiResponse<ScreenDto>(raw));
  }

  public async createScreen(dto: CreateScreenDto): Promise<ScreenDto> {
    const raw = await apiClient.post<unknown>('/api/Screens', dto);
    return screenDtoSchema.parse(unwrapApiResponse<ScreenDto>(raw));
  }

  public async updateScreen(id: number, dto: UpdateScreenDto): Promise<ScreenDto> {
    const raw = await apiClient.put<unknown>(`/api/Screens/${id}`, dto);
    return screenDtoSchema.parse(unwrapApiResponse<ScreenDto>(raw));
  }

  public async deleteScreen(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/Screens/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  // --------------------------------------------------------------------------
  // Role-Screen Permissions (/api/RoleScreenPermissions)
  // --------------------------------------------------------------------------

  public async getPermissionMatrix(signal?: AbortSignal): Promise<RolePermissionMatrixDto[]> {
    const raw = await apiClient.get<unknown>('/api/RoleScreenPermissions/matrix', { signal });
    return z.array(rolePermissionMatrixDtoSchema).parse(unwrapApiResponse<RolePermissionMatrixDto[]>(raw));
  }

  public async getCatalogScreens(signal?: AbortSignal): Promise<ScreenDto[]> {
    const raw = await apiClient.get<unknown>('/api/RoleScreenPermissions/screens', { signal });
    return z.array(screenDtoSchema).parse(unwrapApiResponse<ScreenDto[]>(raw));
  }

  public async getPermissionsByRoleId(
    roleId: number,
    signal?: AbortSignal
  ): Promise<RolePermissionMatrixDto> {
    const raw = await apiClient.get<unknown>(`/api/RoleScreenPermissions/roles/${roleId}`, {
      signal,
    });
    return rolePermissionMatrixDtoSchema.parse(unwrapApiResponse<RolePermissionMatrixDto>(raw));
  }

  public async updateRolePermissions(
    roleId: number,
    dto: UpdateRoleScreenPermissionsDto
  ): Promise<RolePermissionMatrixDto> {
    const raw = await apiClient.put<unknown>(`/api/RoleScreenPermissions/roles/${roleId}`, dto);
    return rolePermissionMatrixDtoSchema.parse(unwrapApiResponse<RolePermissionMatrixDto>(raw));
  }

  public async updateSingleScreenPermission(
    roleId: number,
    screenId: number,
    dto: UpdateSingleScreenPermissionDto
  ): Promise<RoleScreenPermissionDto> {
    const raw = await apiClient.put<unknown>(
      `/api/RoleScreenPermissions/roles/${roleId}/screens/${screenId}`,
      dto
    );
    return roleScreenPermissionDtoSchema.parse(unwrapApiResponse<RoleScreenPermissionDto>(raw));
  }
}

export const rbacRepository = new RbacRepository();
