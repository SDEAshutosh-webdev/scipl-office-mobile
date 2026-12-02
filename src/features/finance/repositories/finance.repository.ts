import { apiClient } from '@/core/api/client';
import type {
  FinanceScopeType,
  FinancialCompareDto,
  FinancialSummaryDto,
  FinancialTrendsDto,
} from '@/contracts/finance';

export class FinanceRepository {
  public async getFinancialSummary(params?: {
    scopeType?: FinanceScopeType;
    scopeId?: string;
    period?: string;
  }): Promise<FinancialSummaryDto> {
    return apiClient.get<FinancialSummaryDto>('/finance/summary', { params });
  }

  public async getFinancialComparison(params?: {
    dimension?: 'division' | 'team' | 'project';
    period?: string;
  }): Promise<FinancialCompareDto> {
    return apiClient.get<FinancialCompareDto>('/finance/compare', { params });
  }

  public async getFinancialTrends(params?: {
    scopeType?: FinanceScopeType;
    scopeId?: string;
    period?: string;
  }): Promise<FinancialTrendsDto> {
    return apiClient.get<FinancialTrendsDto>('/finance/trends', { params });
  }
}

export const financeRepository = new FinanceRepository();
