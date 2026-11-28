import { apiClient } from '@/core/api/client';
import { AttendanceKpis, AttendanceRecord, CursorPage } from '@/contracts/models';

export interface AttendanceRecordsParams {
  status?: string;
  cursor?: string;
  limit?: number;
}

export class AttendanceRepository {
  public async getSummary(period: string = 'today'): Promise<AttendanceKpis> {
    return apiClient.get<AttendanceKpis>('/attendance/summary', { params: { period } });
  }

  public async getRecordsPage(
    params?: AttendanceRecordsParams
  ): Promise<CursorPage<AttendanceRecord>> {
    return apiClient.get<CursorPage<AttendanceRecord>>('/attendance/records', { params });
  }
}

export const attendanceRepository = new AttendanceRepository();
