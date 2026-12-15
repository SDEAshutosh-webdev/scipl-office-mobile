export type FinanceScopeType = 'organisation' | 'division' | 'team' | 'project';

export interface FinancialCompareRow {
  entityId: string;
  entityName: string;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
}

export interface FinancialTrendPoint {
  date: string;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
}
