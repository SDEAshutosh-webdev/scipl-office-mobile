import { apiClient } from '@/core/api/client';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import { AttendanceKpis, AttendanceRecord, CursorPage } from '@/contracts/models';

export interface AttendanceRecordsParams {
  period?: PeriodPreset | string;
  status?: string;
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  employeeId?: string;
  query?: string;
  from?: string;
  to?: string;
  timeZone?: string;
  cursor?: string;
  pageSize?: number;
  limit?: number;
}

export class AttendanceRepository {
  public async getSummary(
    period: PeriodPreset | string = 'today',
    customRange?: {
      from?: string;
      to?: string;
      timeZone?: string;
      divisionId?: string;
      teamId?: string;
      projectId?: string;
      employeeId?: string;
      status?: string;
      query?: string;
    }
  ): Promise<AttendanceKpis> {
    const preset: PeriodPreset =
      period === 'week' || period === 'month' || period === 'custom' ? period : 'today';
    const rangeParams = resolvePeriodQueryParams(preset, customRange);
    return apiClient.get<AttendanceKpis>('/attendance/summary', {
      params: {
        ...rangeParams,
        ...(customRange?.divisionId ? { divisionId: customRange.divisionId } : {}),
        ...(customRange?.teamId ? { teamId: customRange.teamId } : {}),
        ...(customRange?.projectId ? { projectId: customRange.projectId } : {}),
        ...(customRange?.employeeId ? { employeeId: customRange.employeeId } : {}),
        ...(customRange?.status ? { status: customRange.status } : {}),
        ...(customRange?.query ? { query: customRange.query } : {}),
      },
    });
  }

  public async getRecordsPage(
    params?: AttendanceRecordsParams
  ): Promise<CursorPage<AttendanceRecord>> {
    const { limit, pageSize, from, to, timeZone, period, ...rest } = params || {};
    const preset: PeriodPreset =
      period === 'week' || period === 'month' || period === 'custom' ? period : 'today';
    const defaults = resolvePeriodQueryParams(preset);
    const resolvedPageSize = pageSize ?? limit;
    return apiClient.get<CursorPage<AttendanceRecord>>('/attendance/records', {
      params: {
        ...rest,
        from: from ?? defaults.from,
        to: to ?? defaults.to,
        timeZone: timeZone ?? defaults.timeZone,
        ...(resolvedPageSize !== undefined ? { pageSize: resolvedPageSize } : {}),
      },
    });
  }
}

export const attendanceRepository = new AttendanceRepository();
