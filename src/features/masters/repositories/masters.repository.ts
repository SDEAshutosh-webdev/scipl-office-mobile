import { apiClient } from '@/core/api/client';
import {
  BaseQueryParameters,
  buildMasterQueryParams,
  PagedResult,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import type {
  CreateDepartmentDto,
  CreateDivisionDto,
  CreateMunicipalCorporationDto,
  DepartmentDto,
  DivisionDto,
  MunicipalCorporationDto,
  MunicipalCorporationQueryParams,
  UpdateDepartmentDto,
  UpdateDivisionDto,
  UpdateMunicipalCorporationDto,
} from '@/contracts/masters';

export class MastersRepository {
  // --------------------------------------------------------------------------
  // Divisions (/api/Divisions)
  // --------------------------------------------------------------------------

  public async listDivisions(
    params: BaseQueryParameters = {},
    signal?: AbortSignal
  ): Promise<PagedResult<DivisionDto>> {
    const raw = await apiClient.get<unknown>('/api/Divisions', {
      params: buildMasterQueryParams(params),
      signal,
    });
    return unwrapPagedResult<DivisionDto>(raw);
  }

  public async getDivisionById(id: number, signal?: AbortSignal): Promise<DivisionDto> {
    const raw = await apiClient.get<unknown>(`/api/Divisions/${id}`, { signal });
    return unwrapApiResponse<DivisionDto>(raw);
  }

  public async createDivision(dto: CreateDivisionDto): Promise<DivisionDto> {
    const raw = await apiClient.post<unknown>('/api/Divisions', dto);
    return unwrapApiResponse<DivisionDto>(raw);
  }

  public async updateDivision(id: number, dto: UpdateDivisionDto): Promise<DivisionDto> {
    const raw = await apiClient.put<unknown>(`/api/Divisions/${id}`, dto);
    return unwrapApiResponse<DivisionDto>(raw);
  }

  public async deleteDivision(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/Divisions/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  // --------------------------------------------------------------------------
  // Departments (/api/Departments)
  // --------------------------------------------------------------------------

  public async listDepartments(
    params: BaseQueryParameters = {},
    signal?: AbortSignal
  ): Promise<PagedResult<DepartmentDto>> {
    const raw = await apiClient.get<unknown>('/api/Departments', {
      params: buildMasterQueryParams(params),
      signal,
    });
    return unwrapPagedResult<DepartmentDto>(raw);
  }

  public async getDepartmentById(id: number, signal?: AbortSignal): Promise<DepartmentDto> {
    const raw = await apiClient.get<unknown>(`/api/Departments/${id}`, { signal });
    return unwrapApiResponse<DepartmentDto>(raw);
  }

  public async createDepartment(dto: CreateDepartmentDto): Promise<DepartmentDto> {
    const raw = await apiClient.post<unknown>('/api/Departments', dto);
    return unwrapApiResponse<DepartmentDto>(raw);
  }

  public async updateDepartment(id: number, dto: UpdateDepartmentDto): Promise<DepartmentDto> {
    const raw = await apiClient.put<unknown>(`/api/Departments/${id}`, dto);
    return unwrapApiResponse<DepartmentDto>(raw);
  }

  public async deleteDepartment(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/Departments/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }

  // --------------------------------------------------------------------------
  // Municipal Corporations (/api/MunicipalCorporations)
  // --------------------------------------------------------------------------

  public async listMunicipalCorporations(
    params: MunicipalCorporationQueryParams = {},
    signal?: AbortSignal
  ): Promise<PagedResult<MunicipalCorporationDto>> {
    const raw = await apiClient.get<unknown>('/api/MunicipalCorporations', {
      params: buildMasterQueryParams(params, { divisionId: params.divisionId }),
      signal,
    });
    return unwrapPagedResult<MunicipalCorporationDto>(raw);
  }

  public async getMunicipalCorporationById(
    id: number,
    signal?: AbortSignal
  ): Promise<MunicipalCorporationDto> {
    const raw = await apiClient.get<unknown>(`/api/MunicipalCorporations/${id}`, { signal });
    return unwrapApiResponse<MunicipalCorporationDto>(raw);
  }

  public async createMunicipalCorporation(
    dto: CreateMunicipalCorporationDto
  ): Promise<MunicipalCorporationDto> {
    const raw = await apiClient.post<unknown>('/api/MunicipalCorporations', dto);
    return unwrapApiResponse<MunicipalCorporationDto>(raw);
  }

  public async updateMunicipalCorporation(
    id: number,
    dto: UpdateMunicipalCorporationDto
  ): Promise<MunicipalCorporationDto> {
    const raw = await apiClient.put<unknown>(`/api/MunicipalCorporations/${id}`, dto);
    return unwrapApiResponse<MunicipalCorporationDto>(raw);
  }

  public async deleteMunicipalCorporation(id: number): Promise<void> {
    const raw = await apiClient.delete<unknown>(`/api/MunicipalCorporations/${id}`);
    unwrapApiResponse<unknown>(raw, { allowNullData: true });
  }
}

export const mastersRepository = new MastersRepository();
