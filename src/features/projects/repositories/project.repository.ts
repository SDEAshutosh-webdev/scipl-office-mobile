import { z } from 'zod';
import { apiClient } from '@/core/api/client';
import {
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import {
  workProjectDtoSchema,
  type CreateWorkProjectDto,
  type UpdateWorkProjectDto,
  type WorkProjectDto,
  type WorkProjectQueryParams,
} from '@/contracts/projects';

export function buildWorkProjectQueryParams(
  params: WorkProjectQueryParams = {}
): Record<string, unknown> {
  const base = buildMasterQueryParams(params);
  if (params.divisionId !== undefined) base.divisionId = params.divisionId;
  if (params.municipalCorporationId !== undefined) {
    base.municipalCorporationId = params.municipalCorporationId;
  }
  if (params.departmentId !== undefined) base.departmentId = params.departmentId;
  if (params.projectManagerUserId !== undefined) {
    base.projectManagerUserId = params.projectManagerUserId;
  }
  if (params.statusId !== undefined) base.statusId = params.statusId;
  if (params.statusCode && params.statusCode.trim().length > 0) {
    base.statusCode = params.statusCode.trim();
  }
  return base;
}

export class ProjectRepository {
  public async listProjects(
    params: WorkProjectQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<WorkProjectDto>> {
    const raw = await apiClient.get<unknown>('/api/WorkProjects', {
      params: buildWorkProjectQueryParams(params),
      signal,
    });
    const paged = unwrapPagedResult<WorkProjectDto>(raw);
    return {
      ...paged,
      items: z.array(workProjectDtoSchema).parse(paged.items),
    };
  }

  public async getProjectById(id: number, signal?: AbortSignal): Promise<WorkProjectDto> {
    const raw = await apiClient.get<unknown>(`/api/WorkProjects/${id}`, { signal });
    return workProjectDtoSchema.parse(unwrapApiResponse<WorkProjectDto>(raw));
  }

  public async createProject(dto: CreateWorkProjectDto): Promise<WorkProjectDto> {
    const raw = await apiClient.post<unknown>('/api/WorkProjects', dto);
    return workProjectDtoSchema.parse(unwrapApiResponse<WorkProjectDto>(raw));
  }

  public async updateProject(
    id: number,
    dto: UpdateWorkProjectDto
  ): Promise<WorkProjectDto> {
    const raw = await apiClient.put<unknown>(`/api/WorkProjects/${id}`, dto);
    return workProjectDtoSchema.parse(unwrapApiResponse<WorkProjectDto>(raw));
  }

  public async deleteProject(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/WorkProjects/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }
}

export const projectRepository = new ProjectRepository();
