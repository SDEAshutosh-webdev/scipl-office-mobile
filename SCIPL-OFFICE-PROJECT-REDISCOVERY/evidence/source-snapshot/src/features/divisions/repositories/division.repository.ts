import { apiClient } from '@/core/api/client';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import { DivisionItem, DivisionOverviewResponse } from '@/contracts/models';

export class DivisionRepository {
  public async getDivisions(): Promise<DivisionItem[]> {
    return apiClient.get<DivisionItem[]>('/divisions');
  }

  public async getDivisionOverview(
    divisionId: string,
    period: PeriodPreset = 'today',
    customRange?: { from?: string; to?: string; timeZone?: string }
  ): Promise<DivisionOverviewResponse> {
    const params = resolvePeriodQueryParams(period, customRange);
    return apiClient.get<DivisionOverviewResponse>(`/divisions/${divisionId}/overview`, {
      params,
    });
  }
}

export const divisionRepository = new DivisionRepository();
