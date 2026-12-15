import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import type { CompareAnalyticsResponse, TrendSeriesResponse } from '@/contracts/models';

/** Mirrors TaskApp.Application.DTOs.Analytics.CompareAnalyticsDto. */
interface CompareAnalyticsDto {
  period: string;
  items: Array<{
    scopeId: number;
    scopeName: string;
    totalTasks?: number | null;
    completionPercentage?: number | null;
    availability: string;
  }>;
}

/** Mirrors TaskApp.Application.DTOs.Analytics.TrendSeriesDto. */
interface TrendSeriesDto {
  period: string;
  availability: string;
  points: Array<{ date: string; completionPercentage?: number | null }>;
}

const isAvailable = (availability: string) => availability.toLowerCase() === 'available';

export class AnalyticsRepository {
  /** The backend compares divisions only: it accepts `unitType` but ignores it. */
  public async getDivisionCompare(period: string): Promise<CompareAnalyticsResponse> {
    const raw = await apiClient.get<unknown>('/api/Analytics/compare', {
      params: { unitType: 'division', period },
    });
    const dto = unwrapApiResponse<CompareAnalyticsDto>(raw);
    return {
      period: dto.period,
      rows: dto.items.map((item) => ({
        entityId: String(item.scopeId),
        entityName: item.scopeName,
        totalTasks: isAvailable(item.availability) ? item.totalTasks ?? null : null,
        completionPercentage: isAvailable(item.availability)
          ? item.completionPercentage ?? null
          : null,
      })),
    };
  }

  public async getTrends(params: {
    period: string;
    divisionId?: string;
  }): Promise<TrendSeriesResponse> {
    const divisionId = Number(params.divisionId);
    const raw = await apiClient.get<unknown>('/api/Analytics/trends', {
      params: {
        period: params.period,
        ...(Number.isInteger(divisionId) && divisionId > 0 ? { divisionId } : {}),
      },
    });
    const dto = unwrapApiResponse<TrendSeriesDto>(raw);
    // One point is not a trend. The backend currently answers with a single placeholder
    // point (today, 0%), which must never be shown as a real measurement.
    const hasSeries = isAvailable(dto.availability) && dto.points.length >= 2;
    return {
      period: dto.period,
      points: hasSeries
        ? dto.points.map((p) => ({ date: p.date, value: p.completionPercentage ?? null }))
        : [],
    };
  }
}

export const analyticsRepository = new AnalyticsRepository();
