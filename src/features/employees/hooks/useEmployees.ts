import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { employeeRepository } from '../repositories/employee.repository';
import type { EmployeeFilters } from '../types/employee.types';

function useEmployeeAuthScope() {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return { organisationId, accountId, permissionGeneration };
}

export const useEmployeesQuery = (filters?: EmployeeFilters, enabled: boolean = true) => {
  const { organisationId, accountId, permissionGeneration } = useEmployeeAuthScope();
  return useQuery({
    queryKey: [
      ...queryKeys.employeeList(organisationId, filters),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => employeeRepository.getEmployees(filters),
    enabled: enabled && Boolean(organisationId),
  });
};

export const useInfiniteEmployeesQuery = (filters?: EmployeeFilters, pageSize: number = 20) => {
  const { organisationId, accountId, permissionGeneration } = useEmployeeAuthScope();
  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.employeeList(organisationId, { ...filters, paginated: true, pageSize }),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: ({ pageParam }) =>
      employeeRepository.getEmployeesPage({ ...filters, page: pageParam, pageSize }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
    enabled: Boolean(organisationId),
  });
};

export const useEmployeeDetailQuery = (id?: string, employeeCode?: string) => {
  const { organisationId, accountId, permissionGeneration } = useEmployeeAuthScope();
  return useQuery({
    queryKey: queryKeys.employeeDetail(organisationId, id ?? 'none', accountId, permissionGeneration),
    queryFn: () => employeeRepository.findEmployee(id as string, employeeCode as string),
    enabled: Boolean(organisationId && id && employeeCode),
  });
};
