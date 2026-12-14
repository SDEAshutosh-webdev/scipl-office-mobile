import { apiClient } from '@/core/api/client';
import {
  CompareAnalyticsResponse,
  CompareDimension,
  TrendSeriesResponse,
} from '@/contracts/models';

export class AnalyticsRepository {
  public async getCompare(params?: {
    dimension?: CompareDimension;
    period?: string;
  }): Promise<CompareAnalyticsResponse> {
    return apiClient.get<CompareAnalyticsResponse>('/analytics/compare', { params });
  }

  public async getTrends(params?: {
    period?: string;
    divisionId?: string;
  }): Promise<TrendSeriesResponse> {
    return apiClient.get<TrendSeriesResponse>('/analytics/trends', { params });
  }
}

export const analyticsRepository = new AnalyticsRepository();
