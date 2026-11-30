import { apiClient } from '@/core/api/client';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import { DashboardResponse } from '@/contracts/models';

export class DashboardRepository {
  public async getHomeDashboard(
    period: PeriodPreset = 'today',
    customRange?: { from?: string; to?: string; timeZone?: string }
  ): Promise<DashboardResponse> {
    const params = resolvePeriodQueryParams(period, customRange);
    return apiClient.get<DashboardResponse>('/dashboard/home', { params });
  }
}

export const dashboardRepository = new DashboardRepository();
