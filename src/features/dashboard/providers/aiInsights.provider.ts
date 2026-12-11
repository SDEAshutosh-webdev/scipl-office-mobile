import { apiClient } from '@/core/api/client';
import { PeriodPreset } from '@/core/api/periodParams';

export interface AIInsightItem {
  id: string;
  kicker: string;
  title: string;
  body: string;
  tone: 'info' | 'warning' | 'success' | 'danger';
}

export interface AIInsightsResult {
  isSimulated: boolean;
  sourceLabel: string;
  items: AIInsightItem[];
}

export interface IAIInsightsProvider {
  getInsights(params: {
    organisationId: string;
    period: PeriodPreset;
    divisionId?: string | null;
  }): Promise<AIInsightsResult>;
}

export const aiInsightsProvider: IAIInsightsProvider = {
  async getInsights({ period, divisionId }) {
    try {
      return await apiClient.get<AIInsightsResult>('/dashboard/insights', {
        params: {
          period,
          ...(divisionId ? { divisionId } : {}),
        },
      });
    } catch {
      return {
        isSimulated: false,
        sourceLabel: 'Unavailable',
        items: [],
      };
    }
  },
};
