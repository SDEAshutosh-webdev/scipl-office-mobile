import { appConfig } from '@/core/config';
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

const DEV_MOCK_INSIGHTS: AIInsightItem[] = [
  {
    id: 'ins-1',
    kicker: 'WORKLOAD BALANCE',
    title: 'High-priority tasks concentrated in Civil & Survey',
    body: 'Review open hold items in Pune Division to keep weekly completion on schedule.',
    tone: 'warning',
  },
  {
    id: 'ins-2',
    kicker: 'ATTENDANCE & DELIVERY',
    title: 'Morning check-in consistency remains above 90%',
    body: 'Teams with early check-ins completed more assigned deliverables before 4 PM.',
    tone: 'success',
  },
];

export const devMockAIInsightsProvider: IAIInsightsProvider = {
  async getInsights({ divisionId }) {
    if (!__DEV__ || !appConfig.useMockApi) {
      return {
        isSimulated: false,
        sourceLabel: 'Unavailable',
        items: [],
      };
    }

    const filtered = divisionId
      ? DEV_MOCK_INSIGHTS.slice(0, 1)
      : DEV_MOCK_INSIGHTS;

    return {
      isSimulated: true,
      sourceLabel: 'Development Mock Data · Simulated Insights',
      items: filtered,
    };
  },
};
