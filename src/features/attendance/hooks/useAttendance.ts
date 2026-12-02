import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { attendanceRepository, AttendanceRecordsParams } from '../repositories/attendance.repository';

export const useAttendanceSummaryQuery = (period: string = 'today') => {
  const organisationId = useSessionStore((s) => s.organisationId);
  return useQuery({
    queryKey: queryKeys.attendanceSummary(organisationId, period),
    queryFn: () => attendanceRepository.getSummary(period),
  });
};

export const useInfiniteAttendanceRecordsQuery = (
  filters?: string | Omit<AttendanceRecordsParams, 'cursor' | 'limit'>,
  pageSize: number = 20
) => {
  const organisationId = useSessionStore((s) => s.organisationId);
  const resolved = typeof filters === 'string' ? { status: filters } : (filters ?? {});
  return useInfiniteQuery({
    queryKey: queryKeys.attendanceRecords(organisationId, { ...resolved, paginated: true, pageSize }),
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
