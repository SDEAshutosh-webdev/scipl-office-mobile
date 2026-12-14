import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { attendanceRepository, AttendanceRecordsParams } from '../repositories/attendance.repository';

export const useAttendanceSummaryQuery = (
  period: string = 'today',
  filters?: {
    divisionId?: string;
    teamId?: string;
    projectId?: string;
    employeeId?: string;
    status?: string;
    query?: string;
  }
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return useQuery({
    queryKey: queryKeys.attendanceSummary(
      organisationId,
      period,
      filters,
      accountId,
      permissionGeneration
    ),
    queryFn: () => attendanceRepository.getSummary(period, filters),
  });
};

export const useInfiniteAttendanceRecordsQuery = (
  filters?: string | Omit<AttendanceRecordsParams, 'cursor' | 'limit'>,
  pageSize: number = 20
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || s.user?.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const resolved = typeof filters === 'string' ? { status: filters } : (filters ?? {});
  return useInfiniteQuery({
    queryKey: queryKeys.attendanceRecords(
      organisationId,
      { ...resolved, paginated: true, pageSize },
      accountId,
      permissionGeneration
    ),
    queryFn: ({ pageParam }) =>
      attendanceRepository.getRecordsPage({
        ...resolved,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};
