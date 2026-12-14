import { apiClient } from '@/core/api/client';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import { DashboardResponse } from '@/contracts/models';

export interface DashboardFilterQueryParams {
  divisionId?: string | null;
  departmentId?: string | null;
  teamId?: string | null;
  projectId?: string | null;
}

export class DashboardRepository {
  public async getHomeDashboard(
    period: PeriodPreset = 'today',
    customRange?: { from?: string; to?: string; timeZone?: string },
    divisionIdOrFilters?: string | null | DashboardFilterQueryParams
  ): Promise<DashboardResponse> {
    const filters: DashboardFilterQueryParams =
      typeof divisionIdOrFilters === 'string' || divisionIdOrFilters === null || divisionIdOrFilters === undefined
        ? { divisionId: divisionIdOrFilters }
        : divisionIdOrFilters;

    const params = {
      ...resolvePeriodQueryParams(period, customRange),
      ...(filters.divisionId ? { divisionId: filters.divisionId } : {}),
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.teamId ? { teamId: filters.teamId } : {}),
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
    };
    return apiClient.get<DashboardResponse>('/dashboard/home', { params });
  }
}

export const dashboardRepository = new DashboardRepository();
