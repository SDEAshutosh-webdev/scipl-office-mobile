import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import type {
  FinanceScopeType,
  FinancialCompareRow,
  FinancialTrendPoint,
} from '@/contracts/finance';

/** Mirrors TaskApp.Application.DTOs.Finance.FinanceCompareItemDto (fields the app shows). */
interface FinanceCompareItemDto {
  scopeId: number;
  scopeName: string;
  budgetUtilisationPercent: number;
  recoveryPercent: number;
  staffCostSharePercent: number;
  availability: string;
}

/** Mirrors TaskApp.Application.DTOs.Finance.FinanceTrendPointDto (fields the app shows). */
interface FinanceTrendPointDto {
  date: string;
  budgetUtilisationPercent: number;
  recoveryPercent: number;
  staffCostSharePercent: number;
}

const SCOPE_KIND: Record<FinanceScopeType, string> = {
  organisation: 'Organisation',
  division: 'Division',
  team: 'Team',
  project: 'Project',
};

export class FinanceRepository {
  public async getComparison(period: string): Promise<FinancialCompareRow[]> {
    const raw = await apiClient.get<unknown>('/api/Finance/compare', { params: { period } });
    return unwrapApiResponse<FinanceCompareItemDto[]>(raw).map((row, index) => {
      const available = row.availability.toLowerCase() === 'available';
      return {
        // Scope ids repeat across scope kinds and the response omits the kind.
        entityId: `${row.scopeId}-${index}`,
        entityName: row.scopeName,
        budgetUtilisationPct: available ? row.budgetUtilisationPercent : null,
        recoveryPct: available ? row.recoveryPercent : null,
        staffCostSharePct: available ? row.staffCostSharePercent : null,
      };
    });
  }

  public async getTrends(scopeType: FinanceScopeType, scopeId?: string): Promise<FinancialTrendPoint[]> {
    const numericId = Number(scopeId);
    const raw = await apiClient.get<unknown>('/api/Finance/trends', {
      params: {
        scopeKind: SCOPE_KIND[scopeType],
        ...(Number.isInteger(numericId) && numericId > 0 ? { scopeId: numericId } : {}),
      },
    });
    return unwrapApiResponse<FinanceTrendPointDto[]>(raw).map((p) => ({
      date: p.date,
      budgetUtilisationPct: p.budgetUtilisationPercent,
      recoveryPct: p.recoveryPercent,
      staffCostSharePct: p.staffCostSharePercent,
    }));
  }
}

export const financeRepository = new FinanceRepository();
