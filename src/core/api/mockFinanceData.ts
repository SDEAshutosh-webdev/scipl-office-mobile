import { FinanceScopeBreakdownItem } from '@/contracts/finance';

export const DEV_FINANCE_SOURCE_LABEL =
  'Development Aggregate Finance Fixture (Pending Phase 6B ERP Integration)';

export interface DevDivisionFinanceFixture {
  divisionId: string;
  divisionName: string;
  aggregateSalaryExpenditure: number;
  allocatedBudget: number;
  recoveryPct: number;
  staffCostSharePct: number;
  headcount: number;
  teams: FinanceScopeBreakdownItem[];
  projects: FinanceScopeBreakdownItem[];
}

export const DEV_DIVISION_FINANCE_FIXTURES: DevDivisionFinanceFixture[] = [
  {
    divisionId: '1',
    divisionName: 'Operations',
    aggregateSalaryExpenditure: 4250000,
    allocatedBudget: 4400000,
    recoveryPct: 88,
    staffCostSharePct: 34,
    headcount: 142,
    teams: [
      {
        scopeType: 'team',
        scopeId: 't_1',
        scopeName: 'Field Execution Team A',
        aggregateSalaryExpenditure: 1850000,
        allocatedBudget: 1900000,
        budgetUtilisationPct: 97,
        recoveryPct: 91,
        staffCostSharePct: 33,
        headcount: 58,
        availability: 'available',
      },
      {
        scopeType: 'team',
        scopeId: 't_2',
        scopeName: 'Water & Trade',
        aggregateSalaryExpenditure: 2400000,
        allocatedBudget: 2500000,
        budgetUtilisationPct: 96,
        recoveryPct: 86,
        staffCostSharePct: 35,
        headcount: 84,
        availability: 'available',
      },
    ],
    projects: [
      {
        scopeType: 'project',
        scopeId: 'p_1',
        scopeName: 'Smart Water Meter Rollout',
        aggregateSalaryExpenditure: 1620000,
        allocatedBudget: 1700000,
        budgetUtilisationPct: 95,
        recoveryPct: 90,
        staffCostSharePct: 32,
        headcount: 44,
        availability: 'available',
      },
    ],
  },
  {
    divisionId: '2',
    divisionName: 'Engineering',
    aggregateSalaryExpenditure: 5120000,
    allocatedBudget: 5000000,
    recoveryPct: 84,
    staffCostSharePct: 38,
    headcount: 118,
    teams: [
      {
        scopeType: 'team',
        scopeId: 't_3',
        scopeName: 'Core Systems',
        aggregateSalaryExpenditure: 2920000,
        allocatedBudget: 2800000,
        budgetUtilisationPct: 104,
        recoveryPct: 82,
        staffCostSharePct: 39,
        headcount: 64,
        availability: 'available',
      },
      {
        scopeType: 'team',
        scopeId: 't_4',
        scopeName: 'Field Execution Team A',
        aggregateSalaryExpenditure: 2200000,
        allocatedBudget: 2200000,
        budgetUtilisationPct: 100,
        recoveryPct: 86,
        staffCostSharePct: 36,
        headcount: 54,
        availability: 'available',
      },
    ],
    projects: [
      {
        scopeType: 'project',
        scopeId: 'p_2',
        scopeName: 'Civic Portal Phase 2',
        aggregateSalaryExpenditure: 2100000,
        allocatedBudget: 2050000,
        budgetUtilisationPct: 102,
        recoveryPct: 85,
        staffCostSharePct: 37,
        headcount: 49,
        availability: 'available',
      },
    ],
  },
  {
    divisionId: '3',
    divisionName: 'Corporate QA & Compliance',
    aggregateSalaryExpenditure: 1980000,
    allocatedBudget: 2150000,
    recoveryPct: 92,
    staffCostSharePct: 31,
    headcount: 52,
    teams: [],
    projects: [],
  },
  {
    divisionId: '4',
    divisionName: 'Infrastructure & Survey',
    aggregateSalaryExpenditure: 2740000,
    allocatedBudget: 2800000,
    recoveryPct: 89,
    staffCostSharePct: 35,
    headcount: 76,
    teams: [],
    projects: [],
  },
];
