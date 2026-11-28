export type { EmployeeItem } from '@/contracts/models';

export interface EmployeeFilters {
  divisionId?: string;
  teamId?: string;
  status?: string;
  query?: string;
}
