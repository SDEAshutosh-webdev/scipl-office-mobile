import { z } from 'zod';
import { apiClient } from '@/core/api/client';
import {
  BaseQueryParameters,
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import {
  workDependencyTypeDtoSchema,
  workHistoryChangeTypeDtoSchema,
  workItemTypeDtoSchema,
  workPriorityDtoSchema,
  workSeverityDtoSchema,
  workStatusDtoSchema,
  type CreateWorkDependencyTypeDto,
  type CreateWorkHistoryChangeTypeDto,
  type CreateWorkItemTypeDto,
  type CreateWorkPriorityDto,
  type CreateWorkSeverityDto,
  type CreateWorkStatusDto,
  type UpdateWorkDependencyTypeDto,
  type UpdateWorkHistoryChangeTypeDto,
  type UpdateWorkItemTypeDto,
  type UpdateWorkPriorityDto,
  type UpdateWorkSeverityDto,
  type UpdateWorkStatusDto,
  type WorkDependencyTypeDto,
  type WorkHistoryChangeTypeDto,
  type WorkHistoryChangeTypeQueryParams,
  type WorkItemTypeDto,
  type WorkPriorityDto,
  type WorkSeverityDto,
  type WorkStatusDto,
  type WorkStatusQueryParams,
} from '@/contracts/taskConfig';

export interface CatalogCrudRepository<
  TDto,
  TCreate,
  TUpdate,
  TParams extends BaseQueryParameters = BaseQueryParameters,
> {
  list(params?: TParams, signal?: AbortSignal): Promise<PagedResult<TDto>>;
  getById(id: number, signal?: AbortSignal): Promise<TDto>;
  create(dto: TCreate): Promise<TDto>;
  update(id: number, dto: TUpdate): Promise<TDto>;
  remove(id: number): Promise<void>;
}

function createCatalogCrudClient<
  TDto,
  TCreate,
  TUpdate,
  TParams extends BaseQueryParameters = BaseQueryParameters,
>(
  basePath: string,
  schema: z.ZodType<TDto>,
  extraParamsBuilder?: (
    params: TParams
  ) => Record<string, string | number | boolean | null | undefined>
): CatalogCrudRepository<TDto, TCreate, TUpdate, TParams> {
  const listSchema = z.array(schema);

  return {
    async list(params = {} as TParams, signal?: AbortSignal): Promise<PagedResult<TDto>> {
      const raw = await apiClient.get<unknown>(basePath, {
        params: buildMasterQueryParams(
          params,
          extraParamsBuilder ? extraParamsBuilder(params) : undefined
        ),
        signal,
      });
      const paged = unwrapPagedResult<TDto>(raw);
      return {
        ...paged,
        items: listSchema.parse(paged.items),
      };
    },

    async getById(id: number, signal?: AbortSignal): Promise<TDto> {
      const raw = await apiClient.get<unknown>(`${basePath}/${id}`, { signal });
      return schema.parse(unwrapApiResponse<TDto>(raw));
    },

    async create(dto: TCreate): Promise<TDto> {
      const raw = await apiClient.post<unknown>(basePath, dto);
      return schema.parse(unwrapApiResponse<TDto>(raw));
    },

    async update(id: number, dto: TUpdate): Promise<TDto> {
      const raw = await apiClient.put<unknown>(`${basePath}/${id}`, dto);
      return schema.parse(unwrapApiResponse<TDto>(raw));
    },

    async remove(id: number): Promise<void> {
      const raw = await apiClient.delete<unknown>(`${basePath}/${id}`);
      unwrapApiResponse<unknown>(raw, { allowNullData: true });
    },
  };
}

export const taskConfigRepository = {
  workStatuses: createCatalogCrudClient<
    WorkStatusDto,
    CreateWorkStatusDto,
    UpdateWorkStatusDto,
    WorkStatusQueryParams
  >('/api/WorkStatuses', workStatusDtoSchema, (p) => ({
    scopeType: p.scopeType,
    category: p.category,
  })),

  workItemTypes: createCatalogCrudClient<
    WorkItemTypeDto,
    CreateWorkItemTypeDto,
    UpdateWorkItemTypeDto
  >('/api/WorkItemTypes', workItemTypeDtoSchema),

  workPriorities: createCatalogCrudClient<
    WorkPriorityDto,
    CreateWorkPriorityDto,
    UpdateWorkPriorityDto
  >('/api/WorkPriorities', workPriorityDtoSchema),

  workSeverities: createCatalogCrudClient<
    WorkSeverityDto,
    CreateWorkSeverityDto,
    UpdateWorkSeverityDto
  >('/api/WorkSeverities', workSeverityDtoSchema),

  workDependencyTypes: createCatalogCrudClient<
    WorkDependencyTypeDto,
    CreateWorkDependencyTypeDto,
    UpdateWorkDependencyTypeDto
  >('/api/WorkDependencyTypes', workDependencyTypeDtoSchema),

  workHistoryChangeTypes: createCatalogCrudClient<
    WorkHistoryChangeTypeDto,
    CreateWorkHistoryChangeTypeDto,
    UpdateWorkHistoryChangeTypeDto,
    WorkHistoryChangeTypeQueryParams
  >('/api/WorkHistoryChangeTypes', workHistoryChangeTypeDtoSchema, (p) => ({
    category: p.category,
  })),
};
