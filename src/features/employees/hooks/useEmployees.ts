import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { employeeRepository } from '../repositories/employee.repository';
import { EmployeeFilters } from '../types/employee.types';

export const useEmployeesQuery = (filters?: EmployeeFilters) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.employeeList(organisationId, filters),
    queryFn: () => employeeRepository.getEmployees(filters),
  });
};

export const useInfiniteEmployeesQuery = (filters?: EmployeeFilters, pageSize: number = 20) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useInfiniteQuery({
    queryKey: queryKeys.employeeList(organisationId, { ...filters, paginated: true, pageSize }),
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
  return useQuery({
    queryKey: queryKeys.employeeDetail(organisationId, id),
    queryFn: () => employeeRepository.getEmployeeById(id),
    enabled: !!id,
  });
};
