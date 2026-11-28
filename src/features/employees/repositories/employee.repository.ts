import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { EmployeeItem, EmployeeFilters } from '../types/employee.types';

export interface EmployeePageParams extends EmployeeFilters {
  cursor?: string;
  limit?: number;
}

export class EmployeeRepository {
  public async getEmployeesPage(params?: EmployeePageParams): Promise<CursorPage<EmployeeItem>> {
    return apiClient.get<CursorPage<EmployeeItem>>('/employees', { params });
  }

  public async getEmployees(filters?: EmployeeFilters): Promise<EmployeeItem[]> {
    const page = await this.getEmployeesPage(filters);
    return page.items;
  }

  public async getEmployeeById(id: string): Promise<EmployeeItem | undefined> {
    return apiClient.get<EmployeeItem>(`/employees/${id}`);
  }
}

export const employeeRepository = new EmployeeRepository();
