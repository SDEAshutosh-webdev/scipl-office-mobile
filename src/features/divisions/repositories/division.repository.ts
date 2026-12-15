import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import type { DivisionOverview, TaskKpis } from '@/contracts/models';

/** Mirrors TaskApp.Application.DTOs.Dashboard.ScopeOverviewDto. */
interface ScopeOverviewDto {
  scopeId: number;
  name: string;
  taskKpis: TaskKpis;
  memberCount: number;
}

export class DivisionRepository {
  public async getDivisionOverview(
    divisionId: string,
    period: PeriodPreset = 'today'
  ): Promise<DivisionOverview> {
    const { from, to } = resolvePeriodQueryParams(period);
    const raw = await apiClient.get<unknown>(`/api/Dashboard/divisions/${divisionId}/overview`, {
      params: { period, from, to },
    });
    const dto = unwrapApiResponse<ScopeOverviewDto>(raw);
    return {
      id: String(dto.scopeId),
      name: dto.name,
      peopleCount: dto.memberCount,
      taskSummary: dto.taskKpis,
    };
  }
}

export const divisionRepository = new DivisionRepository();
