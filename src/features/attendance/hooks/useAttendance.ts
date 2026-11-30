import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { attendanceRepository } from '../repositories/attendance.repository';

export const useAttendanceSummaryQuery = (period: string = 'today') => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useQuery({
    queryKey: queryKeys.attendanceSummary(activeWorkspaceId, period),
    queryFn: () => attendanceRepository.getSummary(period),
  });
};

export const useInfiniteAttendanceRecordsQuery = (status?: string, pageSize: number = 20) => {
  const activeWorkspaceId = useSessionStore((s) => s.activeWorkspaceId);
  return useInfiniteQuery({
    queryKey: queryKeys.attendanceRecords(activeWorkspaceId, { status, paginated: true, pageSize }),
    queryFn: ({ pageParam }) =>
      attendanceRepository.getRecordsPage({
        status,
        cursor: pageParam as string | undefined,
        pageSize,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
};
