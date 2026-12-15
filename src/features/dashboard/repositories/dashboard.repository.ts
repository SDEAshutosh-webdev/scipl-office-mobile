import { apiClient } from '@/core/api/client';
import { ApiResponse, unwrapApiResponse } from '@/core/api/backendEnvelope';
import { AppError } from '@/core/errors/AppError';
import { PeriodPreset, resolvePeriodQueryParams } from '@/core/api/periodParams';
import { DashboardResponse, DivisionItem } from '@/contracts/models';

export interface DashboardFilterQueryParams {
  divisionId?: string | null;
  departmentId?: string | null;
  teamId?: string | null;
  projectId?: string | null;
}

interface BackendTaskKpiDto {
  total: number;
  open: number;
  closed: number;
  hold: number;
  reopened: number;
  completionPercentage: number;
}

interface BackendDailySummaryDto {
  assignedToday: number;
  dueToday: number;
  myActions: number;
}

interface BackendDivisionPreviewDto {
  divisionId: number;
  code: string;
  name: string;
  memberCount: number;
  openTasks: number;
  closedTasks: number;
  completionPercentage: number;
}

export interface BackendHomeDashboardDto {
  asOf: string;
  period: string;
  fromDate: string;
  toDate: string;
  taskKpis: BackendTaskKpiDto;
  dailySummary: BackendDailySummaryDto;
  divisions: BackendDivisionPreviewDto[];
}

function normalizePeriod(period: string | undefined): PeriodPreset {
  if (period === 'today' || period === 'week' || period === 'month' || period === 'custom') {
    return period;
  }
  return 'today';
}

function validateHomeDashboardDto(dto: unknown): asserts dto is BackendHomeDashboardDto {
  if (!dto || typeof dto !== 'object') {
    throw new AppError({ title: 'Invalid Response', status: 500, kind: 'unknown', detail: 'Home dashboard response is empty.' });
  }
  const d = dto as BackendHomeDashboardDto;
  const kpisValid =
    d.taskKpis &&
    typeof d.taskKpis.total === 'number' &&
    typeof d.taskKpis.open === 'number' &&
    typeof d.taskKpis.closed === 'number' &&
    typeof d.taskKpis.hold === 'number' &&
    typeof d.taskKpis.reopened === 'number' &&
    typeof d.taskKpis.completionPercentage === 'number';
  const dailyValid =
    d.dailySummary &&
    typeof d.dailySummary.assignedToday === 'number' &&
    typeof d.dailySummary.dueToday === 'number' &&
    typeof d.dailySummary.myActions === 'number';
  const divisionsValid =
    Array.isArray(d.divisions) &&
    d.divisions.every(
      (div) =>
        div &&
        typeof div.divisionId === 'number' &&
        typeof div.name === 'string' &&
        typeof div.memberCount === 'number' &&
        typeof div.openTasks === 'number' &&
        typeof div.closedTasks === 'number' &&
        typeof div.completionPercentage === 'number'
    );
  if (!kpisValid || !dailyValid || !divisionsValid) {
    throw new AppError({
      title: 'Invalid Response',
      status: 500,
      kind: 'unknown',
      detail: 'Home dashboard response is missing required nested fields.',
    });
  }
}

export function mapHomeDashboardDto(dto: BackendHomeDashboardDto): DashboardResponse {
  validateHomeDashboardDto(dto);

  const divisions: DivisionItem[] = dto.divisions.map((d) => ({
    id: String(d.divisionId),
    code: d.code,
    name: d.name,
    peopleCount: d.memberCount,
    teamsCount: null,
    projectsCount: null,
    taskKpis: {
      total: null,
      open: d.openTasks,
      closed: d.closedTasks,
      hold: null,
      reopened: null,
      completionPercentage: d.completionPercentage,
    },
    attendanceKpis: null,
    leader: { id: '', name: '' },
  }));

  return {
    period: normalizePeriod(dto.period),
    asOfUtc: dto.asOf,
    taskSummary: {
      total: dto.taskKpis.total,
      open: dto.taskKpis.open,
      closed: dto.taskKpis.closed,
      hold: dto.taskKpis.hold,
      reopened: dto.taskKpis.reopened,
      completionPercentage: dto.taskKpis.completionPercentage,
    },
    attendanceSummary: null,
    dailySummary: {
      assignedToday: dto.dailySummary.assignedToday,
      dueToday: dto.dailySummary.dueToday,
      myActions: dto.dailySummary.myActions,
    },
    divisions,
    teams: null,
    projects: null,
    people: null,
    needsAttention: null,
  };
}

export class DashboardRepository {
  public async getHomeDashboard(
    period: PeriodPreset = 'today',
    customRange?: { from?: string; to?: string; timeZone?: string },
    divisionIdOrFilters?: string | null | DashboardFilterQueryParams
  ): Promise<DashboardResponse> {
    const filters: DashboardFilterQueryParams =
      typeof divisionIdOrFilters === 'string' || divisionIdOrFilters === null || divisionIdOrFilters === undefined
        ? { divisionId: divisionIdOrFilters }
        : divisionIdOrFilters;

    if (filters.departmentId || filters.teamId || filters.projectId) {
      throw new AppError({
        title: 'Unsupported Filter',
        status: 400,
        kind: 'validation',
        detail: 'Home dashboard only supports period and division filters.',
      });
    }

    const range = resolvePeriodQueryParams(period, customRange);
    const numericDivisionId =
      filters.divisionId && /^\d+$/.test(filters.divisionId.trim())
        ? Number(filters.divisionId.trim())
        : undefined;

    const params: Record<string, string | number> = {
      period,
      from: range.from,
      to: range.to,
      ...(numericDivisionId !== undefined ? { divisionId: numericDivisionId } : {}),
    };

    const envelope = await apiClient.get<ApiResponse<BackendHomeDashboardDto>>(
      '/api/Dashboard/home',
      { params }
    );
    return mapHomeDashboardDto(unwrapApiResponse(envelope));
  }
}

export const dashboardRepository = new DashboardRepository();
