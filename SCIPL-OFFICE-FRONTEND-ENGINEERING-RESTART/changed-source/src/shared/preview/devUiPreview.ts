import { appConfig } from '@/core/config';
import type { DashboardResponse, TaskItem, TaskSummaryResponse } from '@/contracts/models';
import type { FinancialSummaryDto } from '@/contracts/finance';

/**
 * Returns true ONLY in development builds when ENABLE_DEV_UI_PREVIEW is explicitly enabled.
 * Always returns false in release builds (!__DEV__).
 */
export function isDevUiPreviewActive(): boolean {
  return typeof __DEV__ !== 'undefined' && Boolean(__DEV__) && appConfig.enableDevUiPreview;
}

const PREVIEW_ACTOR_MD = {
  id: 'emp-preview-1',
  name: 'Managing Director',
  designation: 'Managing Director',
};

const PREVIEW_ACTOR_LEAD = {
  id: 'emp-preview-2',
  name: 'S. Patil',
  designation: 'GIS Lead',
};

export const DEV_PREVIEW_TASKS: TaskItem[] = [
  {
    id: 'preview-task-1',
    organisationId: 'org-dev-01',
    title: 'Verify Ward 12 GIS Property Numbering QC',
    description: 'Review ward-level GIS plot numbering and QC checklist.',
    status: 'InReview',
    priority: 'Urgent',
    progressPercentage: 85,
    assignedBy: PREVIEW_ACTOR_MD,
    assignedTo: PREVIEW_ACTOR_LEAD,
    divisionId: 'preview-div-1',
    divisionName: 'Survey & GIS Division',
    dueAtUtc: '2026-12-16T12:00:00Z',
    assignedAtUtc: '2026-12-12T09:00:00Z',
    allowedActions: ['pass', 'reject', 'comment'],
    attachmentsCount: 2,
    commentsCount: 1,
    rowVersion: 'v1',
  },
];

export const DEV_PREVIEW_HOME_DATA: DashboardResponse = {
  period: 'month',
  asOfUtc: '2026-12-14T06:00:00Z',
  taskSummary: {
    total: 128,
    open: 42,
    closed: 74,
    hold: 7,
    reopened: 5,
    completionPercentage: 58,
  },
  attendanceSummary: {
    totalRecords: 104,
    uniqueEmployeeCount: 104,
    present: 86,
    late: 6,
    absent: 4,
    leave: 5,
    off: 3,
    unknown: 0,
    unit: 'employees',
  },
  dailySummary: {
    assignedToday: 8,
    dueToday: 6,
    myActions: 4,
  },
  divisions: [
    {
      id: 'preview-div-1',
      organisationId: 'org-dev-01',
      name: 'Survey & GIS Division',
      code: 'SURVEY',
      peopleCount: 50,
      teamsCount: 4,
      projectsCount: 3,
      leader: PREVIEW_ACTOR_LEAD,
      taskKpis: {
        total: 64,
        open: 18,
        closed: 42,
        hold: 2,
        reopened: 2,
        completionPercentage: 66,
      },
      attendanceKpis: {
        totalRecords: 50,
        uniqueEmployeeCount: 50,
        present: 44,
        late: 2,
        absent: 1,
        leave: 2,
        off: 1,
        unknown: 0,
        unit: 'employees',
      },
    },
    {
      id: 'preview-div-2',
      organisationId: 'org-dev-01',
      name: 'Site & Engineering Division',
      code: 'SITE',
      peopleCount: 54,
      teamsCount: 5,
      projectsCount: 4,
      leader: { id: 'emp-preview-3', name: 'R. Deshmukh', designation: 'Site Lead' },
      taskKpis: {
        total: 64,
        open: 24,
        closed: 32,
        hold: 5,
        reopened: 3,
        completionPercentage: 50,
      },
      attendanceKpis: {
        totalRecords: 54,
        uniqueEmployeeCount: 54,
        present: 42,
        late: 4,
        absent: 3,
        leave: 3,
        off: 2,
        unknown: 0,
        unit: 'employees',
      },
    },
  ],
  teams: [
    {
      id: 'preview-team-1',
      organisationId: 'org-dev-01',
      name: 'Field Survey Alpha',
      divisionId: 'preview-div-1',
      divisionName: 'Survey & GIS Division',
      lead: PREVIEW_ACTOR_LEAD,
      memberCount: 16,
      openTasksCount: 9,
    },
  ],
  projects: [
    {
      id: 'preview-proj-1',
      organisationId: 'org-dev-01',
      name: 'Pune Municipal GIS Mapping',
      divisionId: 'preview-div-1',
      divisionName: 'Survey & GIS Division',
      manager: PREVIEW_ACTOR_LEAD,
      memberCount: 22,
      completionPercentage: 72,
    },
  ],
  people: [
    {
      id: 'emp-preview-2',
      organisationId: 'org-dev-01',
      employeeCode: 'SCIPL-102',
      name: 'S. Patil',
      designation: 'GIS Lead',
      divisionId: 'preview-div-1',
      divisionName: 'Survey & GIS Division',
      todayAttendance: 'Present',
      openTasksCount: 4,
      closedTasksCount: 12,
    },
  ],
  needsAttention: DEV_PREVIEW_TASKS,
};

export const DEV_PREVIEW_FINANCE_SUMMARY: FinancialSummaryDto = {
  organisationId: 'org-dev-01',
  scopeType: 'organisation',
  scopeId: 'org-dev-01',
  period: 'month',
  currency: 'INR',
  availability: 'available',
  isDevFixture: true,
  sourceLabel: 'Dev UI Preview',
  aggregateSalaryExpenditure: 9200000,
  allocatedBudget: 25000000,
  budgetUtilisationPct: 74,
  recoveryPct: 89,
  staffCostSharePct: 48,
  headcount: 104,
};

export const DEV_PREVIEW_TASK_SUMMARY: TaskSummaryResponse = {
  total: 128,
  open: 42,
  closed: 74,
  hold: 7,
  reopened: 5,
  completionPercentage: 58,
  dueToday: 6,
  overdue: 4,
  asOfUtc: '2026-12-14T06:00:00Z',
};
