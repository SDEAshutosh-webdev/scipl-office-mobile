import { apiClient } from '@/core/api/client';
import { DivisionItem, DivisionOverviewResponse } from '@/contracts/models';

export class DivisionRepository {
  public async getDivisions(): Promise<DivisionItem[]> {
    return apiClient.get<DivisionItem[]>('/divisions');
  }

  public async getDivisionOverview(
    divisionId: string,
    period: 'today' | 'week' | 'month' | 'custom' = 'today'
  ): Promise<DivisionOverviewResponse> {
    return apiClient.get<DivisionOverviewResponse>(`/divisions/${divisionId}/overview`, {
      params: { period },
    });
  }
}

export const divisionRepository = new DivisionRepository();
