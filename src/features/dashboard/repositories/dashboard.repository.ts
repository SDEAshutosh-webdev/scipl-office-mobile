import { apiClient } from '@/core/api/client';
import { DashboardResponse } from '@/contracts/models';

export class DashboardRepository {
  public async getHomeDashboard(
    period: 'today' | 'week' | 'month' | 'custom' = 'today'
  ): Promise<DashboardResponse> {
    return apiClient.get<DashboardResponse>('/dashboard/home', { params: { period } });
  }
}

export const dashboardRepository = new DashboardRepository();
