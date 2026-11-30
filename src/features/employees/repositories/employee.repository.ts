import { apiClient } from '@/core/api/client';
import { CursorPage } from '@/contracts/models';
import { EmployeeItem, EmployeeFilters } from '../types/employee.types';

export interface EmployeePageParams extends EmployeeFilters {
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

export class EmployeeRepository {
  public async getEmployeesPage(params?: EmployeePageParams): Promise<CursorPage<EmployeeItem>> {
    if (!params) {
      return apiClient.get<CursorPage<EmployeeItem>>('/employees');
    }
    const { limit, pageSize, ...rest } = params;
    const resolvedPageSize = pageSize ?? limit;
    return apiClient.get<CursorPage<EmployeeItem>>('/employees', {
      params: {
        ...rest,
        ...(resolvedPageSize !== undefined ? { pageSize: resolvedPageSize } : {}),
      },
    });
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
