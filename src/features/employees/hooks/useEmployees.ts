import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { employeeRepository } from '../repositories/employee.repository';
import { EmployeeFilters } from '../types/employee.types';

export const useEmployeesQuery = (filters?: EmployeeFilters) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.employeeList(activeWorkspaceId, filters),
    queryFn: () => employeeRepository.getEmployees(filters),
  });
};

export const useInfiniteEmployeesQuery = (filters?: EmployeeFilters, pageSize: number = 20) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.employeeList(activeWorkspaceId, { ...filters, paginated: true, pageSize }),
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
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.employeeDetail(activeWorkspaceId, id),
    queryFn: () => employeeRepository.getEmployeeById(id),
    enabled: !!id,
  });
};
