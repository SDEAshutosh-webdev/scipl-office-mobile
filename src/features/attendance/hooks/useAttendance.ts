import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import {
  attendanceRepository,
  type AttendanceRecordsParams,
  type AttendanceSummaryParams,
} from '../repositories/attendance.repository';

function useAttendanceAuthScope() {
  const organisationId = useSessionStore((s) => s.organisationId);
  const accountId = useSessionStore((s) => s.accountId || 'anon');
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  return { organisationId, accountId, permissionGeneration };
}

export const useAttendanceSummaryQuery = (params: AttendanceSummaryParams, enabled = true) => {
  const { organisationId, accountId, permissionGeneration } = useAttendanceAuthScope();
  const { period = 'today', ...filters } = params;
  return useQuery({
    queryKey: queryKeys.attendanceSummary(organisationId, period, filters, accountId, permissionGeneration),
    queryFn: () => attendanceRepository.getSummary(params),
    enabled: enabled && Boolean(organisationId),
  });
};

export const useInfiniteAttendanceRecordsQuery = (
  filters: Omit<AttendanceRecordsParams, 'page' | 'pageSize'>,
  pageSize: number = 20
) => {
  const { organisationId, accountId, permissionGeneration } = useAttendanceAuthScope();
  return useInfiniteQuery({
    queryKey: queryKeys.attendanceRecords(
      organisationId,
      { ...filters, paginated: true, pageSize },
      accountId,
      permissionGeneration
    ),
    queryFn: ({ pageParam }) =>
      attendanceRepository.getRecordsPage({ ...filters, page: pageParam, pageSize }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
    enabled: Boolean(organisationId),
  });
};
