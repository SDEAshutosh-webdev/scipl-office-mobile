import { apiClient } from '@/core/api/client';
import { unwrapApiResponse } from '@/core/api/backendEnvelope';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import type { AttendanceKpis, AttendanceRecord } from '@/contracts/models';

/** Mirrors TaskApp.Application.DTOs.Attendance.AttendanceSummaryDto. */
interface AttendanceSummaryDto {
  unit: string;
  totalRecords: number;
  uniqueEmployeeCount: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  off: number;
  unknown: number;
}

/** Mirrors TaskApp.Application.DTOs.Attendance.AttendanceRecordDto. */
interface AttendanceRecordDto {
  id: number;
  userId: number;
  employeeName: string;
  businessDate: string;
  status: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
}

export interface AttendanceSummaryParams {
  period?: PeriodPreset;
  divisionId?: string;
  teamId?: string;
}

export interface AttendanceRecordsParams extends AttendanceSummaryParams {
  status?: string;
  userId?: string;
  page?: number;
  pageSize?: number;
}

export interface AttendanceRecordsPage {
  items: AttendanceRecord[];
  /** Null when the server returned a short page, i.e. there is nothing more to load. */
  nextPage: number | null;
}

const KNOWN_STATUSES: ReadonlySet<string> = new Set(['Present', 'Late', 'Absent', 'Leave', 'Off']);

function toNumericId(value?: string): number | undefined {
  const n = Number(value);
  return value && Number.isInteger(n) && n > 0 ? n : undefined;
}

function buildScopeQuery(params: AttendanceSummaryParams): Record<string, string | number> {
  const period = params.period ?? 'today';
  const { from, to } = resolvePeriodQueryParams(period);
  const divisionId = toNumericId(params.divisionId);
  const teamId = toNumericId(params.teamId);
  return {
    period,
    from,
    to,
    ...(divisionId !== undefined ? { divisionId } : {}),
    ...(teamId !== undefined ? { teamId } : {}),
  };
}

function mapRecord(dto: AttendanceRecordDto): AttendanceRecord {
  return {
    id: String(dto.id),
    employeeId: String(dto.userId),
    employeeName: dto.employeeName,
    businessDate: dto.businessDate,
    checkInTime: dto.checkInTime ?? undefined,
    checkOutTime: dto.checkOutTime ?? undefined,
    status: KNOWN_STATUSES.has(dto.status) ? (dto.status as AttendanceRecord['status']) : 'Unknown',
  };
}

export class AttendanceRepository {
  public async getSummary(params: AttendanceSummaryParams = {}): Promise<AttendanceKpis> {
    const raw = await apiClient.get<unknown>('/api/Attendance/summary', {
      params: buildScopeQuery(params),
    });
    const dto = unwrapApiResponse<AttendanceSummaryDto>(raw);
    return {
      totalRecords: dto.totalRecords,
      uniqueEmployeeCount: dto.uniqueEmployeeCount,
      present: dto.present,
      late: dto.late,
      absent: dto.absent,
      leave: dto.leave,
      off: dto.off,
      unknown: dto.unknown,
      unit: dto.unit === 'employees' ? 'employees' : 'employee-days',
    };
  }

  public async getRecordsPage(params: AttendanceRecordsParams = {}): Promise<AttendanceRecordsPage> {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const userId = toNumericId(params.userId);
    const raw = await apiClient.get<unknown>('/api/Attendance/records', {
      params: {
        ...buildScopeQuery(params),
        ...(params.status ? { status: params.status } : {}),
        ...(userId !== undefined ? { userId } : {}),
        page,
        pageSize,
      },
    });
    const rows = unwrapApiResponse<AttendanceRecordDto[]>(raw);
    return {
      items: rows.map(mapRecord),
      nextPage: rows.length >= pageSize ? page + 1 : null,
    };
  }
}

export const attendanceRepository = new AttendanceRepository();
