export type FinanceAvailability = 'available' | 'restricted' | 'unavailable' | 'missing';

export type FinanceScopeType = 'organisation' | 'division' | 'team' | 'project';

export interface FinanceScopeBreakdownItem {
  scopeType: FinanceScopeType;
  scopeId: string;
  scopeName: string;
  aggregateSalaryExpenditure: number | null;
  allocatedBudget: number | null;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
  headcount: number | null;
  availability: FinanceAvailability;
}

export type ProjectTeamExpenditureDto = FinanceScopeBreakdownItem;

export interface FinancialSummaryDto {
  organisationId: string;
  scopeType: FinanceScopeType;
  scopeId: string;
  period: string;
  currency: string;
  availability: FinanceAvailability;
  isDevFixture: boolean;
  sourceLabel: string;
  aggregateSalaryExpenditure: number | null;
  allocatedBudget: number | null;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
  headcount: number | null;
  divisionBreakdown?: FinanceScopeBreakdownItem[];
  teamBreakdown?: FinanceScopeBreakdownItem[];
  projectBreakdown?: FinanceScopeBreakdownItem[];
}

export interface FinancialCompareRowDto {
  entityId: string;
  entityName: string;
  scopeType: FinanceScopeType;
  aggregateSalaryExpenditure: number | null;
  allocatedBudget: number | null;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
  availability: FinanceAvailability;
}

export interface FinancialCompareDto {
  organisationId: string;
  dimension: 'division' | 'team' | 'project';
  period: string;
  currency: string;
  availability: FinanceAvailability;
  isDevFixture: boolean;
  sourceLabel: string;
  rows: FinancialCompareRowDto[];
}

export interface FinancialTrendPointDto {
  label: string;
  dateIso: string;
  aggregateSalaryExpenditure: number | null;
  budgetUtilisationPct: number | null;
  recoveryPct: number | null;
  staffCostSharePct: number | null;
}

export interface FinancialTrendsDto {
  organisationId: string;
  scopeType: FinanceScopeType;
  scopeId: string;
  period: string;
  currency: string;
  availability: FinanceAvailability;
  isDevFixture: boolean;
  sourceLabel: string;
  points: FinancialTrendPointDto[];
}
