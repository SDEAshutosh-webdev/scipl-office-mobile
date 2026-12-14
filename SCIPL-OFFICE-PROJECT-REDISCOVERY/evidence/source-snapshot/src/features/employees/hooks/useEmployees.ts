import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { employeeRepository } from '../repositories/employee.repository';
import { EmployeeFilters } from '../types/employee.types';

export const useEmployeesQuery = (filters?: EmployeeFilters, enabled: boolean = true) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: [
      ...queryKeys.employeeList(organisationId, filters),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: () => employeeRepository.getEmployees(filters),
    enabled,
  });
};

export const useInfiniteEmployeesQuery = (filters?: EmployeeFilters, pageSize: number = 20) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useInfiniteQuery({
    queryKey: [
      ...queryKeys.employeeList(organisationId, { ...filters, paginated: true, pageSize }),
      accountId,
      `perm:${permissionGeneration}`,
    ],
    queryFn: ({ pageParam }) =>
      employeeRepository.getEmployeesPage({
        ...filters,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};

export const useEmployeeDetailQuery = (id: string) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: queryKeys.employeeDetail(organisationId, id, accountId, permissionGeneration),
    queryFn: () => employeeRepository.getEmployeeById(id),
    enabled: !!id,
  });
};
