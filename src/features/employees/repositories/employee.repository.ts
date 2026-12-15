import type { EmployeeItem } from '@/contracts/models';
import type { AssignableUserDto } from '@/contracts/teams';
import { teamRepository } from '@/features/teams/repositories/team.repository';

export interface EmployeePageParams {
  query?: string;
  divisionId?: string;
  page?: number;
  pageSize?: number;
}

export interface EmployeePage {
  items: EmployeeItem[];
  nextPage: number | null;
}

/**
 * The directory endpoint returns identity only. Attendance and task counts are left
 * undefined so the UI hides them instead of showing a made-up zero.
 */
export function mapAssignableUserToEmployee(user: AssignableUserDto): EmployeeItem {
  return {
    id: String(user.userId),
    employeeCode: user.employeeCode,
    name: user.fullName,
    designation: user.primaryRole,
    divisionId: String(user.divisionId),
    divisionName: user.divisionName,
    phone: user.phoneNumber || undefined,
    email: user.email ?? undefined,
  };
}

export class EmployeeRepository {
  public async getEmployeesPage(params: EmployeePageParams = {}): Promise<EmployeePage> {
    const divisionId = Number(params.divisionId);
    const paged = await teamRepository.getAssignableUsers({
      search: params.query,
      divisionId: Number.isInteger(divisionId) && divisionId > 0 ? divisionId : undefined,
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 20,
    });
    return {
      items: paged.items.map(mapAssignableUserToEmployee),
      nextPage: paged.hasNextPage ? paged.pageNumber + 1 : null,
    };
  }

  public async getEmployees(params: EmployeePageParams = {}): Promise<EmployeeItem[]> {
    return (await this.getEmployeesPage({ pageSize: 100, ...params })).items;
  }

  /** No get-by-id endpoint exists, so the directory is searched by employee code. */
  public async findEmployee(id: string, employeeCode: string): Promise<EmployeeItem | null> {
    const page = await this.getEmployeesPage({ query: employeeCode, pageSize: 100 });
    return page.items.find((e) => e.id === id) ?? null;
  }
}

export const employeeRepository = new EmployeeRepository();
