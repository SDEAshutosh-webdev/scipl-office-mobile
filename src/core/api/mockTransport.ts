import { AppError } from '../errors/AppError';
import {
  CANONICAL_ACTION_REGISTRY,
  CanonicalActionCode,
  DEV_SIMULATION_POLICY_BOUNDARIES,
  discoverAllowedWorkflowActions,
  evaluateWorkflowAction,
  getLatestWorkflowTemplate,
  getNextStageInTemplate,
  simulateDevWorkflowTransition,
  TaskWorkflowSnapshot,
  WorkflowActorContext,
  WorkflowChecklistItem,
  WorkflowStageCode,
  WorkflowTemplateCode,
  WorkflowTemplateDefinition,
} from '@/shared/workflow';
import {
  canAccessResource,
  hasAnyCapability,
  OrganisationalMemberships,
  ResourceAccessContext,
  ScopedRoleAssignment,
} from '../auth/authorization';
import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import {
  initialMockTasks,
  mockAttendanceRecords,
  mockDivisions,
  mockTeams,
  mockProjects,
  mockEmployees,
  mockNotifications,
  mockPerformerCategories,
  mockOrgBetaDivision,
  mockOrgBetaEmployee,
  mockOrgBetaTask,
} from './mockFixtures';
import { PeriodPreset, resolvePeriodQueryParams } from './periodParams';
import {
  DEV_DIVISION_FINANCE_FIXTURES,
  DEV_FINANCE_SOURCE_LABEL,
} from './mockFinanceData';
import type {
  FinanceScopeBreakdownItem,
  FinanceScopeType,
  FinancialCompareDto,
  FinancialCompareRowDto,
  FinancialSummaryDto,
  FinancialTrendPointDto,
  FinancialTrendsDto,
} from '@/contracts/finance';

export interface MockAuthContext {
  userId?: string;
  accountId?: string;
  employeeId?: string;
  displayName?: string;
  designation?: string;
  organisationId?: string | null;
  roleAssignments: readonly ScopedRoleAssignment[];
  memberships: OrganisationalMemberships | null;
}
import {
  TaskItem,
  TaskActionCode,
  TaskCreateRequest,
  TaskBulkCreateRequest,
  RecurringTaskCreateRequest,
  TaskActionRequest,
  TaskAttachment,
  TaskComment,
  TimelineEvent,
  DailySummary,
  TaskKpis,
  TaskSummaryResponse,
  ReviewQueueSummaryResponse,
  EligibleReviewerItem,
  CompareAnalyticsResponse,
  CompareDimension,
  TrendSeriesResponse,
  AttendanceKpis,
  AttendanceRecord,
  NotificationItem,
  DivisionItem,
  EmployeeItem,
  TeamItem,
  ProjectItem,
  CursorPage,
  DashboardResponse,
  DivisionOverviewResponse,
  TaskType,
  TaskPriority,
  WorkingCalendarConfig,
  PrioritySuggestionRuleConfig,
  TaskChangeRequest,
  AssignmentBatchSummary,
} from '@/contracts/models';
import {
  AdminEmployeeOnboardRequest,
  AdminEmployeeRecord,
  AdminOrgUnitUpsertRequest,
  AppConfigSettings,
  AssignScopedRoleRequest,
  AuditLogItem,
  CreateCustomRoleRequest,
  CreateDelegationRequest,
  CustomRoleDefinition,
  DepartmentItem,
  RoleDelegationItem,
} from '@/contracts/admin';

class MockTransportService {
  private divisions: DivisionItem[] = [
    ...mockDivisions.map((d) => ({ ...d, organisationId: d.organisationId ?? 'org-scipl' })),
    mockOrgBetaDivision,
  ];
  private teams: TeamItem[] = mockTeams.map((t) => ({
    ...t,
    organisationId: t.organisationId ?? 'org-scipl',
  }));
  private projects: ProjectItem[] = mockProjects.map((p) => ({
    ...p,
    organisationId: p.organisationId ?? 'org-scipl',
  }));
  private employees: EmployeeItem[] = [
    ...mockEmployees.map((e) => ({ ...e, organisationId: e.organisationId ?? 'org-scipl' })),
    mockOrgBetaEmployee,
  ];
  private tasks: TaskItem[] = [
    ...initialMockTasks.map((t) => ({ ...t, organisationId: t.organisationId ?? 'org-scipl' })),
    mockOrgBetaTask,
  ];
  private uploadedAttachments = new Map<
    string,
    TaskAttachment & {
      organisationId: string;
      uploadedByAccountId: string;
      uploadedByEmployeeId: string;
      localUri: string;
      sha256?: string;
      sharedWithAccountIds?: string[];
      sharedWithEmployeeIds?: string[];
    }
  >();
  private recurrenceSchedules = new Map<
    string,
    {
      scheduleId: string;
      organisationId: string;
      title: string;
      description: string;
      priority: TaskItem['priority'];
      recipients: Array<{
        employeeId: string;
        divisionId?: string;
        teamId?: string;
        projectId?: string;
      }>;
      frequency: string;
      interval: number;
      estimatedDurationMinutes: number;
      workflowTemplateCode?: WorkflowTemplateCode;
      workflowVersion?: number;
      designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
      checklistItems?: string[];
      attachmentIds?: string[];
      active: boolean;
      stoppedAtUtc?: string;
      stoppedBy?: string;
      occurrencesGenerated: number;
      generatedOccurrenceKeys: Set<string>;
    }
  >();
  private employeeRoleAssignments = new Map<string, ScopedRoleAssignment[]>([
    [
      'emp-md-01',
      [
        {
          roleId: 'role-md',
          roleCode: 'MD',
          roleName: 'Managing Director',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: [
            'dashboard.view',
            'tasks.view',
            'tasks.assign',
            'tasks.assign.bulk',
            'tasks.review',
            'tasks.qa',
            'tasks.qc',
            'tasks.approve',
            'tasks.verify',
            'tasks.close',
            'tasks.reopen',
          ],
        },
      ],
    ],
    [
      'emp_1',
      [
        {
          roleId: 'role-md',
          roleCode: 'MD',
          roleName: 'Managing Director',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: [
            'tasks.view',
            'tasks.assign',
            'tasks.review',
            'tasks.qa',
            'tasks.qc',
            'tasks.approve',
            'tasks.verify',
            'tasks.close',
          ],
        },
      ],
    ],
    [
      'emp-dm-01',
      [
        {
          roleId: 'role-dm-div-a',
          roleCode: 'DIVISION_MANAGER',
          roleName: 'Division Manager',
          scopeType: 'division',
          scopeId: 'div-a',
          capabilities: ['tasks.view', 'tasks.assign', 'tasks.review', 'tasks.approve'],
        },
      ],
    ],
    [
      'emp-multi-01',
      [
        {
          roleId: 'role-custom-qa',
          roleCode: 'QUALITY_AUDITOR',
          roleName: 'Quality Auditor (Custom)',
          scopeType: 'division',
          scopeId: 'div-b',
          capabilities: ['tasks.view', 'tasks.qa', 'tasks.approve'],
        },
      ],
    ],
    [
      'emp_102',
      [
        {
          roleId: 'role-qa-102',
          roleCode: 'QUALITY_OFFICER',
          roleName: 'Junior Quality Officer',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: ['tasks.view', 'tasks.review', 'tasks.qa', 'tasks.qc'],
        },
      ],
    ],
    [
      'emp_2',
      [
        {
          roleId: 'role-dm-2',
          roleCode: 'DIVISION_MANAGER',
          roleName: 'Division Manager',
          scopeType: 'division',
          scopeId: '2',
          capabilities: ['tasks.view', 'tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify'],
        },
      ],
    ],
    [
      'emp_3',
      [
        {
          roleId: 'role-dm-3',
          roleCode: 'DIVISION_MANAGER',
          roleName: 'Division Manager',
          scopeType: 'division',
          scopeId: '3',
          capabilities: ['tasks.view', 'tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify'],
        },
      ],
    ],
    [
      'emp_4',
      [
        {
          roleId: 'role-dm-4',
          roleCode: 'DIVISION_MANAGER',
          roleName: 'Division Manager',
          scopeType: 'division',
          scopeId: '4',
          capabilities: ['tasks.view', 'tasks.review', 'tasks.qa', 'tasks.qc', 'tasks.approve', 'tasks.verify'],
        },
      ],
    ],
  ]);
  private notifications: NotificationItem[] = mockNotifications.map((n) => ({
    ...n,
    organisationId: n.organisationId ?? 'org-scipl',
  }));
  private comments: Record<string, TaskComment[]> = {
    tsk_101: [
      {
        id: 'c_1',
        taskId: 'tsk_101',
        author: { id: 'emp_1', name: 'Ashok Rao', designation: 'Managing Director' },
        content: 'Please ensure high-resolution before-and-after photos are attached.',
        createdAtUtc: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
      },
      {
        id: 'c_2',
        taskId: 'tsk_101',
        author: { id: 'emp_101', name: 'Mahesh Gaikwad', designation: 'Assistant Engineer' },
        content: 'Noted sir. Heavy machinery has cleared 800m so far. On track for completion by 4 PM.',
        createdAtUtc: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
      },
    ],
  };
  private timeline: Record<string, TimelineEvent[]> = {
    tsk_101: [
      {
        id: 'tl_1',
        taskId: 'tsk_101',
        action: 'Assigned',
        actor: { id: 'emp_1', name: 'Ashok Rao', designation: 'Managing Director' },
        timestampUtc: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        details: 'Initial assignment to Mahesh Gaikwad',
      },
      {
        id: 'tl_2',
        taskId: 'tsk_101',
        action: 'Started',
        actor: { id: 'emp_101', name: 'Mahesh Gaikwad', designation: 'Assistant Engineer' },
        timestampUtc: new Date(Date.now() - 20 * 3600 * 1000).toISOString(),
        details: 'Status changed to InProgress (25%)',
      },
      {
        id: 'tl_3',
        taskId: 'tsk_101',
        action: 'Progress Updated',
        actor: { id: 'emp_101', name: 'Mahesh Gaikwad', designation: 'Assistant Engineer' },
        timestampUtc: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
        details: 'Progress updated to 65%',
      },
    ],
  };

  // KPI Calculations
  public getTaskKpis(): TaskKpis {
    const total = this.tasks.length;
    const closed = this.tasks.filter((t) => t.status === 'Closed').length;
    const hold = this.tasks.filter((t) => t.status === 'Hold').length;
    const reopened = this.tasks.filter((t) => t.status === 'Reopened').length;
    const open = total - closed;
    const completionPercentage = total > 0 ? Math.round((closed / total) * 100) : 0;

    return {
      total,
      open,
      closed,
      hold,
      reopened,
      completionPercentage,
    };
  }

  public getDailySummary(): DailySummary {
    return {
      assignedToday: this.tasks.filter(
        (t) =>
          new Date(t.assignedAtUtc).toDateString() === new Date().toDateString()
      ).length + 3,
      dueToday: this.tasks.filter(
        (t) => new Date(t.dueAtUtc).toDateString() === new Date().toDateString()
      ).length + 2,
      myActions: this.tasks.filter(
        (t) => t.status === 'InReview' || t.status === 'QA'
      ).length,
    };
  }

  public getAttendanceKpis(
    paramsOrCtx?:
      | {
          period?: string;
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
      | MockAuthContext
      | null,
    maybeAuthContext?: MockAuthContext | null
  ): AttendanceKpis {
    const isParams =
      paramsOrCtx &&
      !('roleAssignments' in paramsOrCtx) &&
      !('organisationId' in paramsOrCtx);
    const params = isParams
      ? (paramsOrCtx as {
          period?: string;
          from?: string;
          to?: string;
          timeZone?: string;
          divisionId?: string;
          teamId?: string;
          projectId?: string;
          employeeId?: string;
          status?: string;
          query?: string;
        })
      : undefined;
    const authContext = isParams ? maybeAuthContext : (paramsOrCtx as MockAuthContext | null | undefined);
    const effectiveParams =
      !params?.period && !params?.from && !params?.to
        ? { ...params, period: 'today' }
        : params;
    const records = this.filterAuthorizedAttendanceRecords(effectiveParams, authContext);
    const uniqueEmployees = new Set(records.map((r) => r.employeeId));
    return {
      totalRecords: records.length,
      uniqueEmployeeCount: uniqueEmployees.size,
      present: records.filter((r) => r.status === 'Present').length,
      late: records.filter((r) => r.status === 'Late').length,
      absent: records.filter((r) => r.status === 'Absent').length,
      leave: records.filter((r) => r.status === 'Leave').length,
      off: records.filter((r) => r.status === 'Off').length,
      unknown: 0,
      unit: records.length > uniqueEmployees.size ? 'employee-days' : 'employees',
    };
  }

  private nowMsProvider: () => number = () => Date.now();
  private liveAuthorityManagedEmployees = new Set<string>();
  private sodSelfApprovalExceptionEnabled = false;
  private taskTypeWorkflowMap: Record<TaskType, WorkflowTemplateCode> = {
    general: 'general',
    office: 'office',
    it: 'it',
    qa: 'qa',
    survey: 'survey',
    support: 'support',
  };
  private prioritySuggestionRule: PrioritySuggestionRuleConfig = {
    urgentMaxDays: 1,
    highMaxDays: 3,
    normalMaxDays: 7,
    isConfigurable: true,
  };
  private workingCalendars = new Map<string, WorkingCalendarConfig>();
  private taskChangeRequests = new Map<string, TaskChangeRequest>();

  public setClockProvider(provider: (() => number) | null): void {
    this.nowMsProvider = provider ?? (() => Date.now());
  }

  public resetClockProvider(): void {
    this.nowMsProvider = () => Date.now();
  }

  private requireAuthContext(authContext?: MockAuthContext | null): MockAuthContext {
    if (
      !authContext ||
      !authContext.organisationId ||
      !(authContext.employeeId || authContext.userId)
    ) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Authenticated account and organisation context are required.',
      });
    }
    const orgId = authContext.organisationId;
    const empId = authContext.employeeId || authContext.userId;
    if (empId) {
      const meta = this.employeeAdminMeta.get(empId);
      if (meta && (!meta.isActive || meta.accountStatus === 'Deactivated' || meta.accountStatus === 'None')) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Employee account is deactivated or not provisioned.',
        });
      }
      if (this.liveAuthorityManagedEmployees.has(empId)) {
        const liveAssignments = this.getEffectiveRoleAssignmentsForEmployee(empId, orgId);
        return {
          ...authContext,
          roleAssignments: liveAssignments,
        };
      }
      // Even for non-admin-managed synthetic test contexts, exclude deactivated roles and merge active delegations
      const activeTestRoles = authContext.roleAssignments.filter((a) => {
        const roleDef = this.customRoles.find(
          (r) => r.organisationId === orgId && (r.id === a.roleId || r.code === a.roleCode)
        );
        return roleDef ? roleDef.isActive : true;
      });
      const activeDelegations = this.getEffectiveRoleAssignmentsForEmployee(empId, orgId).filter((a) =>
        a.roleCode.startsWith('DELEGATED_')
      );
      return {
        ...authContext,
        roleAssignments: [...activeTestRoles, ...activeDelegations],
      };
    }
    return authContext;
  }

  private getActorIdentity(ctx: MockAuthContext): { id: string; name: string; designation: string } {
    const empId = ctx.employeeId || ctx.userId || 'unknown';
    const emp = this.employees.find((e) => e.id === empId);
    return {
      id: empId,
      name: ctx.displayName || emp?.name || empId,
      designation: ctx.designation || emp?.designation || 'Employee',
    };
  }

  private getLocalDateKey(isoUtc: string, timeZone = 'Asia/Kolkata'): string {
    try {
      const dt = new Date(isoUtc);
      if (Number.isNaN(dt.getTime())) return '';
      return new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dt);
    } catch {
      return isoUtc.split('T')[0] || '';
    }
  }

  private canAccessAny(
    assignments: readonly ScopedRoleAssignment[],
    capabilities: readonly string[],
    context: ResourceAccessContext
  ): boolean {
    return capabilities.some((cap) => canAccessResource(assignments, cap, context));
  }

  private canViewTask(task: TaskItem, authContext?: MockAuthContext | null): boolean {
    const ctx = this.requireAuthContext(authContext);
    const resourceOrgId = task.organisationId ?? 'org-scipl';
    if (resourceOrgId !== ctx.organisationId) {
      return false;
    }

    const orgId = ctx.organisationId;
    const assignments = ctx.roleAssignments;
    const taskCaps = ['tasks.view', 'tasks.read'];

    if (
      this.canAccessAny(assignments, taskCaps, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      })
    ) {
      return true;
    }

    const taskDivId =
      task.divisionId ??
      (task.divisionName
        ? this.divisions.find(
            (d) => d.name === task.divisionName && (d.organisationId ?? 'org-scipl') === resourceOrgId
          )?.id
        : undefined);
    if (
      taskDivId &&
      this.canAccessAny(assignments, taskCaps, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: taskDivId,
      })
    ) {
      return true;
    }

    const taskTeamId =
      task.teamId ??
      (task.teamName
        ? this.teams.find(
            (tm) => tm.name === task.teamName && (tm.organisationId ?? 'org-scipl') === resourceOrgId
          )?.id
        : undefined);
    if (
      taskTeamId &&
      this.canAccessAny(assignments, taskCaps, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'team',
        scopeId: taskTeamId,
      })
    ) {
      return true;
    }

    if (
      task.projectId &&
      this.canAccessAny(assignments, taskCaps, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'project',
        scopeId: task.projectId,
      })
    ) {
      return true;
    }

    const empId = ctx.employeeId || ctx.userId;
    if (
      empId &&
      (task.assignedTo.id === empId || task.assignedBy.id === empId) &&
      this.canAccessAny(assignments, [...taskCaps, 'tasks.read.self'], {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'self',
        scopeId: empId,
      })
    ) {
      return true;
    }

    return false;
  }

  private canPerformTaskScopeCapability(
    task: TaskItem,
    capabilities: readonly string[],
    ctx: MockAuthContext,
    allowAssigneeSelf = false
  ): boolean {
    const resourceOrgId = task.organisationId ?? 'org-scipl';
    if (resourceOrgId !== ctx.organisationId) return false;
    const orgId = ctx.organisationId;
    const assignments = ctx.roleAssignments;

    if (
      this.canAccessAny(assignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      })
    ) {
      return true;
    }

    const taskDivId =
      task.divisionId ??
      (task.divisionName
        ? this.divisions.find(
            (d) => d.name === task.divisionName && (d.organisationId ?? 'org-scipl') === resourceOrgId
          )?.id
        : undefined);
    if (
      taskDivId &&
      this.canAccessAny(assignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: taskDivId,
      })
    ) {
      return true;
    }

    const taskTeamId =
      task.teamId ??
      (task.teamName
        ? this.teams.find(
            (t) => t.name === task.teamName && (t.organisationId ?? 'org-scipl') === resourceOrgId
          )?.id
        : undefined);
    if (
      taskTeamId &&
      this.canAccessAny(assignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'team',
        scopeId: taskTeamId,
      })
    ) {
      return true;
    }

    if (
      task.projectId &&
      this.canAccessAny(assignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'project',
        scopeId: task.projectId,
      })
    ) {
      return true;
    }

    const empId = ctx.employeeId || ctx.userId;
    if (
      allowAssigneeSelf &&
      empId &&
      task.assignedTo.id === empId &&
      this.canAccessAny(assignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'self',
        scopeId: empId,
      })
    ) {
      return true;
    }

    return false;
  }

  private isValidTransition(status: TaskItem['status'], code: TaskActionCode): boolean {
    switch (code) {
      case 'start':
        return status === 'Assigned' || status === 'Reopened';
      case 'progress':
        return status === 'Assigned' || status === 'InProgress' || status === 'Reopened';
      case 'block':
        return status === 'Assigned' || status === 'InProgress' || status === 'Reopened';
      case 'resume':
        return status === 'Hold';
      case 'submit':
        return status === 'InProgress';
      case 'approveReview':
      case 'rejectReview':
        return status === 'InReview';
      case 'passQA':
      case 'failQA':
        return status === 'QA';
      case 'requestChanges':
        return status === 'InReview' || status === 'QA';
      case 'close':
        return status === 'InReview' || status === 'QA' || status === 'QAPassed' || status === 'InProgress';
      case 'reopen':
        return status === 'Closed';
      case 'reassign':
        return status !== 'Closed';
      default:
        return false;
    }
  }

  private getRequiredActionCapabilities(code: TaskActionCode): {
    caps: string[];
    allowAssigneeSelf: boolean;
  } {
    switch (code) {
      case 'start':
      case 'progress':
      case 'submit':
        return { caps: ['tasks.progress', 'tasks.execute', 'tasks.assign'], allowAssigneeSelf: true };
      case 'block':
      case 'resume':
        return { caps: ['tasks.hold', 'tasks.progress', 'tasks.approve'], allowAssigneeSelf: true };
      case 'approveReview':
      case 'rejectReview':
        return { caps: ['tasks.review', 'tasks.approve'], allowAssigneeSelf: false };
      case 'passQA':
      case 'failQA':
        return { caps: ['tasks.qa', 'tasks.approve'], allowAssigneeSelf: false };
      case 'requestChanges':
        return { caps: ['tasks.review', 'tasks.qa', 'tasks.approve'], allowAssigneeSelf: false };
      case 'close':
        return { caps: ['tasks.close', 'tasks.approve'], allowAssigneeSelf: false };
      case 'reopen':
        return { caps: ['tasks.reopen'], allowAssigneeSelf: false };
      case 'reassign':
        return { caps: ['tasks.reassign', 'tasks.assign'], allowAssigneeSelf: false };
      default: {
        const canonical = CANONICAL_ACTION_REGISTRY[code as CanonicalActionCode];
        if (canonical) {
          return {
            caps: [...canonical.requiredCapabilities],
            allowAssigneeSelf: Boolean(canonical.allowAssigneeSelf),
          };
        }
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unsupported task action code: '${String(code)}'.`,
        });
      }
    }
  }

  private buildWorkflowActorContext(task: TaskItem, ctx: MockAuthContext): WorkflowActorContext {
    const actorId = ctx.employeeId || ctx.userId || '';
    return {
      actorEmployeeId: actorId,
      organisationId: ctx.organisationId,
      isAssignee: task.assignedTo.id === actorId,
      isAssigner: task.assignedBy.id === actorId,
      hasTaskScopeAccess: this.canViewTask(task, ctx),
      hasCapability: (cap: string) =>
        this.canPerformTaskScopeCapability(task, [cap], ctx, true),
    };
  }

  private mapWorkflowStageToLegacyStatus(snapshot: TaskWorkflowSnapshot): TaskItem['status'] {
    if (snapshot.lifecycleStatus === 'Cancelled' || snapshot.currentStageCode === 'cancelled') {
      return 'Cancelled';
    }
    if (snapshot.lifecycleStatus === 'Closed' || snapshot.currentStageCode === 'closed') {
      return 'Closed';
    }
    if (snapshot.lifecycleStatus === 'OnHold' || snapshot.lifecycleStatus === 'Blocked') {
      return 'Hold';
    }
    if (snapshot.isCurrentlyReopened && snapshot.lifecycleStatus === 'Active') {
      return 'Reopened';
    }
    switch (snapshot.currentStageCode) {
      case 'assigned':
      case 'accepted':
        return 'Assigned';
      case 'working':
        return 'InProgress';
      case 'review':
      case 'qc':
      case 'verification':
        return 'InReview';
      case 'qa':
        return 'QA';
      case 'approval':
        return 'QAPassed';
      default:
        return 'InProgress';
    }
  }

  private resolveCanonicalActionCode(
    code: TaskActionCode,
    snapshot: TaskWorkflowSnapshot
  ): CanonicalActionCode {
    if (code in CANONICAL_ACTION_REGISTRY) {
      return code as CanonicalActionCode;
    }
    const stage = snapshot.currentStageCode;
    if (code === 'approveReview') {
      if (stage !== 'review') {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'approveReview' is only valid at the 'review' stage (current: '${stage ?? 'none'}').`,
        });
      }
      return 'pass';
    }
    if (code === 'rejectReview') {
      if (stage !== 'review') {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'rejectReview' is only valid at the 'review' stage (current: '${stage ?? 'none'}').`,
        });
      }
      return 'reject';
    }
    if (code === 'passQA') {
      if (stage !== 'qa') {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'passQA' is only valid at the 'qa' stage (current: '${stage ?? 'none'}').`,
        });
      }
      return 'pass';
    }
    if (code === 'failQA') {
      if (stage !== 'qa') {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'failQA' is only valid at the 'qa' stage (current: '${stage ?? 'none'}').`,
        });
      }
      return 'reject';
    }
    if (code === 'requestChanges') {
      if (!stage || !['review', 'qa', 'qc', 'approval', 'verification'].includes(stage)) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'requestChanges' is only valid at a review/QA/approval gate stage.`,
        });
      }
      return 'reject';
    }
    if (code === 'close') {
      const template = getLatestWorkflowTemplate(snapshot.workflowTemplateCode);
      const nextStage = stage ? getNextStageInTemplate(template, stage) : null;
      if (nextStage !== 'closed') {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Alias 'close' is only valid when the next stage in the workflow is 'closed'.`,
        });
      }
      return 'pass';
    }
    throw new AppError({
      title: 'Validation Error',
      status: 400,
      detail: `Unsupported task action code '${String(code)}' for canonical workflow.`,
    });
  }

  private authorizeTaskActionActor(
    task: TaskItem,
    code: TaskActionCode,
    ctx: MockAuthContext
  ): { allowed: boolean; reason?: string } {
    if (!this.canViewTask(task, ctx)) {
      return { allowed: false, reason: 'Task is outside your authorised scope.' };
    }
    const sodCodes: TaskActionCode[] = [
      'approveReview',
      'rejectReview',
      'passQA',
      'failQA',
      'close',
      'approveHold',
      'approveExtension',
    ];
    if (sodCodes.includes(code)) {
      const actor = this.getActorIdentity(ctx);
      const isSelf = actor.id === task.assignedTo?.id;
      if (isSelf) {
        const hasExplicitSodException =
          this.sodSelfApprovalExceptionEnabled &&
          this.canPerformTaskScopeCapability(task, ['tasks.sod.exception'], ctx, false);
        if (!hasExplicitSodException) {
          return {
            allowed: false,
            reason:
              'Separation of duties violation (PDR-04): employees cannot approve or verify their own work without explicit approved exception configuration.',
          };
        }
      }
    }
    const { caps, allowAssigneeSelf } = this.getRequiredActionCapabilities(code);
    if (!this.canPerformTaskScopeCapability(task, caps, ctx, allowAssigneeSelf)) {
      return {
        allowed: false,
        reason: `Missing required permission for action '${code}'.`,
      };
    }
    return { allowed: true };
  }

  private authorizeTaskAction(
    task: TaskItem,
    code: TaskActionCode,
    ctx: MockAuthContext
  ): { allowed: boolean; reason?: string } {
    const actorAuth = this.authorizeTaskActionActor(task, code, ctx);
    if (!actorAuth.allowed) {
      return actorAuth;
    }
    if (!this.isValidTransition(task.status, code)) {
      return {
        allowed: false,
        reason: `Action '${code}' is not valid when task status is '${task.status}'.`,
      };
    }
    return { allowed: true };
  }

  public deriveAllowedActions(task: TaskItem, authContext?: MockAuthContext | null): TaskActionCode[] {
    if (!authContext || !authContext.organisationId) return [];
    if (task.workflowSnapshot && !task.workflowSnapshot.isProvisionalLegacySnapshot) {
      const wfActor = this.buildWorkflowActorContext(task, authContext);
      return discoverAllowedWorkflowActions(
        task.workflowSnapshot,
        wfActor,
        DEV_SIMULATION_POLICY_BOUNDARIES
      );
    }
    const allCodes: TaskActionCode[] = [
      'start',
      'progress',
      'block',
      'resume',
      'submit',
      'approveReview',
      'rejectReview',
      'passQA',
      'failQA',
      'close',
      'requestChanges',
      'reopen',
      'reassign',
    ];
    return allCodes.filter((code) => this.authorizeTaskAction(task, code, authContext).allowed);
  }

  // Tasks
  public listTasks(
    params?: {
      status?: string;
      priority?: string;
      assignedToId?: string;
      assignedById?: string;
      employeeId?: string;
      divisionId?: string;
      divisionName?: string;
      teamId?: string;
      projectId?: string;
      from?: string;
      to?: string;
      timeZone?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskItem[] {
    const ctx = this.requireAuthContext(authContext);
    let result = this.tasks.filter((t) => this.canViewTask(t, ctx));

    if (params?.timeZone) {
      try {
        new Intl.DateTimeFormat('en-CA', { timeZone: params.timeZone }).format(new Date());
      } catch {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Invalid timeZone parameter: '${params.timeZone}'.`,
        });
      }
    }

    let fromMs: number | null = null;
    if (params?.from) {
      fromMs = Date.parse(params.from);
      if (Number.isNaN(fromMs)) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Malformed 'from' date parameter: '${params.from}'.`,
        });
      }
    }
    let toMs: number | null = null;
    if (params?.to) {
      toMs = Date.parse(params.to);
      if (Number.isNaN(toMs)) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Malformed 'to' date parameter: '${params.to}'.`,
        });
      }
    }
    if (fromMs !== null && toMs !== null && fromMs > toMs) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `'from' date cannot be later than 'to' date.`,
      });
    }

    if (params?.divisionId) {
      const orgId = ctx.organisationId!;
      const div = this.divisions.find(
        (d) => d.id === params.divisionId && (d.organisationId ?? 'org-scipl') === orgId
      );
      const canScopeDiv = this.canAccessAny(
        ctx.roleAssignments,
        ['tasks.view', 'tasks.read', 'tasks.read.self'],
        {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: params.divisionId,
        }
      );
      if (!div || !canScopeDiv) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Requested division filter is outside your authorised organisation scope.',
        });
      }
      result = result.filter(
        (t) => t.divisionId === params.divisionId || (!t.divisionId && t.divisionName === div.name)
      );
    }
    if (params?.teamId) {
      const orgId = ctx.organisationId!;
      const team = this.teams.find(
        (tm) => tm.id === params.teamId && (tm.organisationId ?? 'org-scipl') === orgId
      );
      if (!team) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown teamId filter: '${params.teamId}'.`,
        });
      }
      result = result.filter((t) => t.teamId === team.id || (!t.teamId && t.teamName === team.name));
    }
    if (params?.projectId) {
      const orgId = ctx.organisationId!;
      const project = this.projects.find(
        (p) => p.id === params.projectId && (p.organisationId ?? 'org-scipl') === orgId
      );
      if (!project) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown projectId filter: '${params.projectId}'.`,
        });
      }
      result = result.filter(
        (t) => t.projectId === project.id || (!t.projectId && t.projectName === project.name)
      );
    }
    if (params?.divisionName) {
      result = result.filter((t) => t.divisionName === params.divisionName);
    }
    if (params?.status) {
      result = result.filter((t) => t.status.toLowerCase() === params.status?.toLowerCase());
    }
    if (params?.priority) {
      result = result.filter((t) => t.priority.toLowerCase() === params.priority?.toLowerCase());
    }
    if (params?.assignedToId) {
      result = result.filter((t) => t.assignedTo.id === params.assignedToId);
    }
    if (params?.assignedById) {
      result = result.filter((t) => t.assignedBy.id === params.assignedById);
    }
    if (params?.employeeId) {
      result = result.filter(
        (t) => t.assignedTo.id === params.employeeId || t.assignedBy.id === params.employeeId
      );
    }
    if (fromMs !== null) {
      result = result.filter((t) => new Date(t.dueAtUtc).getTime() >= fromMs!);
    }
    if (toMs !== null) {
      result = result.filter((t) => new Date(t.dueAtUtc).getTime() <= toMs!);
    }
    if (params?.query) {
      const q = params.query.toLowerCase();
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.assignedTo.name.toLowerCase().includes(q) ||
          (t.divisionName && t.divisionName.toLowerCase().includes(q)) ||
          (t.teamName && t.teamName.toLowerCase().includes(q))
      );
    }

    return result.map((t) => ({
      ...t,
      allowedActions: this.deriveAllowedActions(t, ctx),
    }));
  }

  public getTaskSummary(
    params?: {
      status?: string;
      priority?: string;
      assignedToId?: string;
      assignedById?: string;
      employeeId?: string;
      divisionId?: string;
      divisionName?: string;
      teamId?: string;
      projectId?: string;
      from?: string;
      to?: string;
      timeZone?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskSummaryResponse {
    const ctx = this.requireAuthContext(authContext);
    if (params?.divisionId) {
      const orgId = ctx.organisationId!;
      const canScopeDivision = this.canAccessAny(
        ctx.roleAssignments,
        ['tasks.view', 'tasks.read'],
        {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: params.divisionId,
        }
      );
      if (!canScopeDivision) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Division ${params.divisionId} summary is outside your authorised scope.`,
        });
      }
    }
    const authorized = this.listTasks(params, ctx);
    const total = authorized.length;
    const closed = authorized.filter((t) => t.status === 'Closed').length;
    const cancelled = authorized.filter((t) => t.status === 'Cancelled').length;
    const open = total - closed - cancelled;
    const hold = authorized.filter((t) => t.status === 'Hold').length;
    const reopened = authorized.filter((t) => t.status === 'Reopened').length;

    const tz = params?.timeZone || 'Asia/Kolkata';
    const nowMs = Date.now();
    const todayStr = this.getLocalDateKey(new Date(nowMs).toISOString(), tz);
    let dueToday = 0;
    let overdue = 0;
    for (const t of authorized) {
      if (t.status === 'Closed' || t.status === 'Cancelled') continue;
      const dueMs = new Date(t.dueAtUtc).getTime();
      if (!Number.isNaN(dueMs)) {
        if (dueMs < nowMs) {
          overdue++;
        } else if (this.getLocalDateKey(t.dueAtUtc, tz) === todayStr) {
          dueToday++;
        }
      }
    }

    return {
      total,
      open,
      closed,
      hold,
      reopened,
      dueToday,
      overdue,
      completionPercentage: total > 0 ? Math.round((closed / total) * 100) : 0,
      asOfUtc: new Date().toISOString(),
    };
  }

  public listReviewQueue(
    params?: {
      divisionId?: string;
      divisionName?: string;
      teamId?: string;
      projectId?: string;
      employeeId?: string;
      stage?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const gateStages = new Set(['review', 'qa', 'qc', 'approval', 'verification']);

    if (params?.divisionId) {
      const div = this.divisions.find(
        (d) => d.id === params.divisionId && (d.organisationId ?? 'org-scipl') === orgId
      );
      if (!div) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown divisionId filter: '${params.divisionId}'.`,
        });
      }
      const canScopeDiv = this.canAccessAny(
        ctx.roleAssignments,
        ['tasks.view', 'tasks.read', 'tasks.review', 'tasks.qa', 'tasks.approve'],
        {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: params.divisionId,
        }
      );
      if (!canScopeDiv) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Requested division filter is outside your authorised scope.',
        });
      }
    }
    if (params?.teamId) {
      const team = this.teams.find(
        (tm) => tm.id === params.teamId && (tm.organisationId ?? 'org-scipl') === orgId
      );
      if (!team) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown teamId filter: '${params.teamId}'.`,
        });
      }
    }
    if (params?.projectId) {
      const project = this.projects.find(
        (p) => p.id === params.projectId && (p.organisationId ?? 'org-scipl') === orgId
      );
      if (!project) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown projectId filter: '${params.projectId}'.`,
        });
      }
    }
    if (params?.employeeId) {
      const emp = this.employees.find(
        (e) => e.id === params.employeeId && (e.organisationId ?? 'org-scipl') === orgId
      );
      if (!emp) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown employeeId filter: '${params.employeeId}'.`,
        });
      }
    }

    let candidates = this.tasks.filter((t) => {
      if (!this.canViewTask(t, ctx)) return false;
      if (t.status === 'Closed' || t.status === 'Cancelled') return false;

      const snap = t.workflowSnapshot;
      const stage = snap?.currentStageCode ?? null;
      const isGateStage =
        (stage !== null && gateStages.has(stage)) ||
        (!snap && (t.status === 'InReview' || t.status === 'QA' || t.status === 'QAPassed'));
      const hasPendingHold = snap?.pendingRequests.holdRequest?.status === 'Pending';
      const hasPendingExtension = snap?.pendingRequests.extensionRequest?.status === 'Pending';

      if (!isGateStage && !hasPendingHold && !hasPendingExtension) return false;

      const allowed = this.deriveAllowedActions(t, ctx);
      const canActOnGate =
        isGateStage &&
        (allowed.includes('pass') ||
          allowed.includes('reject') ||
          allowed.includes('approveReview') ||
          allowed.includes('passQA'));
      const canActOnHold =
        hasPendingHold && (allowed.includes('approveHold') || allowed.includes('denyHold'));
      const canActOnExtension =
        hasPendingExtension &&
        (allowed.includes('approveExtension') || allowed.includes('denyExtension'));

      return canActOnGate || canActOnHold || canActOnExtension;
    });

    if (params?.divisionId) {
      const divName = this.divisions.find((d) => d.id === params.divisionId)?.name;
      candidates = candidates.filter(
        (t) => t.divisionId === params.divisionId || (!t.divisionId && t.divisionName === divName)
      );
    }
    if (params?.divisionName) {
      candidates = candidates.filter((t) => t.divisionName === params.divisionName);
    }
    if (params?.teamId) {
      const teamName = this.teams.find((tm) => tm.id === params.teamId)?.name;
      candidates = candidates.filter(
        (t) => t.teamId === params.teamId || (!t.teamId && t.teamName === teamName)
      );
    }
    if (params?.projectId) {
      const projName = this.projects.find((p) => p.id === params.projectId)?.name;
      candidates = candidates.filter(
        (t) => t.projectId === params.projectId || (!t.projectId && t.projectName === projName)
      );
    }
    if (params?.employeeId) {
      candidates = candidates.filter(
        (t) => t.assignedTo.id === params.employeeId || t.assignedBy.id === params.employeeId
      );
    }
    if (params?.stage) {
      candidates = candidates.filter(
        (t) => t.workflowSnapshot?.currentStageCode === params.stage
      );
    }
    if (params?.query) {
      const q = params.query.toLowerCase();
      candidates = candidates.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.assignedTo.name.toLowerCase().includes(q) ||
          (t.divisionName && t.divisionName.toLowerCase().includes(q))
      );
    }

    return candidates.map((t) => ({
      ...t,
      allowedActions: this.deriveAllowedActions(t, ctx),
    }));
  }

  public getReviewQueueSummary(
    params?: {
      divisionId?: string;
      divisionName?: string;
      teamId?: string;
      projectId?: string;
      employeeId?: string;
      stage?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): ReviewQueueSummaryResponse {
    const queue = this.listReviewQueue(params, authContext);
    let reviewStageCount = 0;
    let qaStageCount = 0;
    let approvalStageCount = 0;
    let verificationStageCount = 0;
    let pendingHoldRequestsCount = 0;
    let pendingExtensionRequestsCount = 0;

    for (const t of queue) {
      const allowed = t.allowedActions;
      const canActOnGate =
        allowed.includes('pass') ||
        allowed.includes('reject') ||
        allowed.includes('approveReview') ||
        allowed.includes('passQA');
      const canActOnHold = allowed.includes('approveHold') || allowed.includes('denyHold');
      const canActOnExtension =
        allowed.includes('approveExtension') || allowed.includes('denyExtension');

      if (canActOnGate) {
        const stage = t.workflowSnapshot?.currentStageCode;
        if (stage === 'review' || (!stage && t.status === 'InReview')) reviewStageCount++;
        else if (stage === 'qa' || stage === 'qc' || (!stage && t.status === 'QA')) qaStageCount++;
        else if (stage === 'approval' || (!stage && t.status === 'QAPassed')) approvalStageCount++;
        else if (stage === 'verification') verificationStageCount++;
      }

      if (canActOnHold && t.workflowSnapshot?.pendingRequests.holdRequest?.status === 'Pending') {
        pendingHoldRequestsCount++;
      }
      if (
        canActOnExtension &&
        t.workflowSnapshot?.pendingRequests.extensionRequest?.status === 'Pending'
      ) {
        pendingExtensionRequestsCount++;
      }
    }

    return {
      totalPending: queue.length,
      reviewStageCount,
      qaStageCount,
      approvalStageCount,
      verificationStageCount,
      pendingHoldRequestsCount,
      pendingExtensionRequestsCount,
    };
  }

  public getTask(id: string, authContext?: MockAuthContext | null): TaskItem | undefined {
    const ctx = this.requireAuthContext(authContext);
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return undefined;
    if (!this.canViewTask(task, ctx)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Access to this task is outside your authorised scope.',
      });
    }
    return {
      ...task,
      allowedActions: this.deriveAllowedActions(task, ctx),
    };
  }

  private validateRecipientForAssignment(
    recipient: { employeeId: string; divisionId?: string; teamId?: string; projectId?: string },
    ctx: MockAuthContext,
    capabilities: readonly string[] = ['tasks.assign']
  ): EmployeeItem {
    const employee = this.employees.find((e) => e.id === recipient.employeeId);
    if (!employee) {
      throw new AppError({
        title: 'Invalid Recipient',
        status: 400,
        detail: `Unknown employee ID: ${recipient.employeeId}`,
      });
    }
    const resourceOrgId = employee.organisationId ?? 'org-scipl';
    if (resourceOrgId !== ctx.organisationId) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Cannot assign tasks to an employee in another organisation.',
      });
    }
    const orgId = ctx.organisationId;
    const isPermitted =
      this.canAccessAny(ctx.roleAssignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, capabilities, {
        organisationId: resourceOrgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: employee.divisionId,
      }) ||
      (employee.teamId
        ? this.canAccessAny(ctx.roleAssignments, capabilities, {
            organisationId: resourceOrgId,
            activeOrganisationId: orgId,
            scopeType: 'team',
            scopeId: employee.teamId,
          })
        : false) ||
      (employee.id === (ctx.employeeId || ctx.userId) &&
        this.canAccessAny(ctx.roleAssignments, capabilities, {
          organisationId: resourceOrgId,
          activeOrganisationId: orgId,
          scopeType: 'self',
          scopeId: employee.id,
        }));

    if (!isPermitted) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `You do not have permission to assign tasks to ${employee.name}.`,
      });
    }
    return employee;
  }

  public uploadAttachment(
    meta: {
      name: string;
      sizeBytes: number;
      mimeType: string;
      localUri?: string;
      fileRef?: string;
      sha256?: string;
      sharedWithEmployeeIds?: string[];
      sharedWithAccountIds?: string[];
    },
    authContext?: MockAuthContext | null
  ): TaskAttachment {
    const ctx = this.requireAuthContext(authContext);
    const trimmedName = meta.name?.trim();
    const fileRef = (meta.localUri ?? meta.fileRef)?.trim();
    if (
      !trimmedName ||
      !Number.isFinite(meta.sizeBytes) ||
      meta.sizeBytes <= 0 ||
      !meta.mimeType?.trim() ||
      !fileRef
    ) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail:
          'Valid attachment name, positive sizeBytes, mimeType, and local file reference (localUri) are required for upload.',
      });
    }
    const serverId = `srv_att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id: serverId,
      taskId: '',
      name: trimmedName,
      sizeBytes: meta.sizeBytes,
      mimeType: meta.mimeType.trim(),
      scanStatus: 'Ready' as const,
      uploadedAtUtc: new Date().toISOString(),
      organisationId: ctx.organisationId!,
      uploadedByAccountId: ctx.accountId || ctx.userId || '',
      uploadedByEmployeeId: ctx.employeeId || ctx.userId || '',
      localUri: fileRef,
      sha256: meta.sha256,
      sharedWithAccountIds: meta.sharedWithAccountIds,
      sharedWithEmployeeIds: meta.sharedWithEmployeeIds,
    };
    this.uploadedAttachments.set(serverId, record);
    return {
      id: record.id,
      taskId: record.taskId,
      name: record.name,
      sizeBytes: record.sizeBytes,
      mimeType: record.mimeType,
      scanStatus: record.scanStatus,
      uploadedAtUtc: record.uploadedAtUtc,
    };
  }

  private resolveAndValidateAttachmentIds(
    attachmentIds: readonly string[],
    existingIds: ReadonlySet<string>,
    taskId: string,
    ctx: MockAuthContext
  ): TaskAttachment[] {
    const resolved: TaskAttachment[] = [];
    const seen = new Set<string>(existingIds);
    const actorAccountId = ctx.accountId || ctx.userId || '';
    const actorEmployeeId = ctx.employeeId || ctx.userId || '';
    for (const rawId of attachmentIds) {
      const id = rawId?.trim();
      if (!id) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: 'Attachment ID cannot be empty.',
        });
      }
      if (seen.has(id)) {
        throw new AppError({
          title: 'Conflict',
          status: 409,
          detail: `Attachment '${id}' is already associated with this task.`,
        });
      }
      const stored = this.uploadedAttachments.get(id);
      if (!stored) {
        throw new AppError({
          title: 'Not Found',
          status: 404,
          detail: `Unknown or unverified server attachmentId '${id}'. Upload must complete before association.`,
        });
      }
      if (stored.organisationId !== ctx.organisationId) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Attachment '${id}' belongs to another organisation.`,
        });
      }
      const isUploader =
        (Boolean(actorAccountId) && stored.uploadedByAccountId === actorAccountId) ||
        (Boolean(actorEmployeeId) && stored.uploadedByEmployeeId === actorEmployeeId);
      const isShared =
        (Boolean(actorAccountId) && stored.sharedWithAccountIds?.includes(actorAccountId)) ||
        (Boolean(actorEmployeeId) && stored.sharedWithEmployeeIds?.includes(actorEmployeeId));
      if (!isUploader && !isShared) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Attachment '${id}' is owned by another account and has not been shared with you.`,
        });
      }
      seen.add(id);
      resolved.push({
        id: stored.id,
        taskId,
        name: stored.name,
        sizeBytes: stored.sizeBytes,
        mimeType: stored.mimeType,
        scanStatus: stored.scanStatus,
        uploadedAtUtc: stored.uploadedAtUtc,
      });
    }
    return resolved;
  }

  private getRoleAssignmentsForEmployee(
    employeeId: string,
    ctx: MockAuthContext
  ): readonly ScopedRoleAssignment[] {
    if (employeeId === (ctx.employeeId || ctx.userId)) {
      const orgId = ctx.organisationId!;
      const live = this.getEffectiveRoleAssignmentsForEmployee(employeeId, orgId);
      return live.length > 0 ? live : ctx.roleAssignments;
    }
    return this.getEffectiveRoleAssignmentsForEmployee(employeeId, ctx.organisationId!);
  }

  private isEmployeeEligibleForStage(
    assignments: readonly ScopedRoleAssignment[],
    stage: WorkflowStageCode,
    template: WorkflowTemplateDefinition,
    scope: { organisationId: string; divisionId?: string; teamId?: string; projectId?: string }
  ): boolean {
    const requiredCaps = template.stageCapabilities?.[stage];
    if (!requiredCaps || requiredCaps.length === 0) {
      return false;
    }
    if (
      this.canAccessAny(assignments, requiredCaps, {
        organisationId: scope.organisationId,
        activeOrganisationId: scope.organisationId,
        scopeType: 'organisation',
      })
    ) {
      return true;
    }
    if (
      scope.divisionId &&
      this.canAccessAny(assignments, requiredCaps, {
        organisationId: scope.organisationId,
        activeOrganisationId: scope.organisationId,
        scopeType: 'division',
        scopeId: scope.divisionId,
      })
    ) {
      return true;
    }
    if (
      scope.teamId &&
      this.canAccessAny(assignments, requiredCaps, {
        organisationId: scope.organisationId,
        activeOrganisationId: scope.organisationId,
        scopeType: 'team',
        scopeId: scope.teamId,
      })
    ) {
      return true;
    }
    if (
      scope.projectId &&
      this.canAccessAny(assignments, requiredCaps, {
        organisationId: scope.organisationId,
        activeOrganisationId: scope.organisationId,
        scopeType: 'project',
        scopeId: scope.projectId,
      })
    ) {
      return true;
    }
    return false;
  }

  public getEligibleReviewers(
    params?: {
      workflowTemplateCode?: WorkflowTemplateCode;
      stageCode?: WorkflowStageCode;
      divisionId?: string;
      teamId?: string;
      projectId?: string;
      excludeEmployeeId?: string;
    },
    authContext?: MockAuthContext | null
  ): EligibleReviewerItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const template = getLatestWorkflowTemplate(params?.workflowTemplateCode ?? 'general');
    const verificationStages = params?.stageCode
      ? [params.stageCode]
      : template.stages.filter((s) => Boolean(template.stageCapabilities?.[s]?.length));

    const results: EligibleReviewerItem[] = [];
    const seenIds = new Set<string>();
    const addCandidate = (candidate: {
      id: string;
      name: string;
      designation: string;
      divisionId: string;
      divisionName: string;
      teamId?: string;
    }) => {
      if (seenIds.has(candidate.id)) return;
      if (
        DEV_SIMULATION_POLICY_BOUNDARIES.enforceSeparationOfDuties &&
        params?.excludeEmployeeId &&
        candidate.id === params.excludeEmployeeId
      ) {
        return;
      }
      const assignments = this.getRoleAssignmentsForEmployee(candidate.id, ctx);
      const eligibleStages = verificationStages.filter((stage) =>
        this.isEmployeeEligibleForStage(assignments, stage, template, {
          organisationId: orgId,
          divisionId: params?.divisionId,
          teamId: params?.teamId,
          projectId: params?.projectId,
        })
      );
      if (eligibleStages.length > 0) {
        seenIds.add(candidate.id);
        results.push({
          employeeId: candidate.id,
          name: candidate.name,
          designation: candidate.designation,
          divisionId: candidate.divisionId,
          divisionName: candidate.divisionName,
          teamId: candidate.teamId,
          eligibleStages,
        });
      }
    };

    for (const emp of this.employees) {
      if ((emp.organisationId ?? 'org-scipl') !== orgId) continue;
      addCandidate(emp);
    }
    const actorId = ctx.employeeId || ctx.userId;
    if (actorId && !seenIds.has(actorId)) {
      addCandidate({
        id: actorId,
        name: ctx.displayName || actorId,
        designation: ctx.designation || 'Employee',
        divisionId: params?.divisionId || '1',
        divisionName: 'Organisation',
      });
    }
    return results;
  }

  private validateDesignatedReviewers(
    designatedReviewers: Partial<Record<WorkflowStageCode, string>> | undefined,
    template: WorkflowTemplateDefinition,
    recipientEmployeeId: string,
    scope: { divisionId?: string; teamId?: string; projectId?: string },
    ctx: MockAuthContext
  ): void {
    const orgId = ctx.organisationId!;
    if (designatedReviewers) {
      for (const [stageKey, reviewerId] of Object.entries(designatedReviewers)) {
        if (!reviewerId) continue;
        const stage = stageKey as WorkflowStageCode;
        if (!template.stages.includes(stage)) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Stage '${stage}' does not belong to workflow template '${template.code}'.`,
          });
        }
        const emp = this.employees.find(
          (e) => e.id === reviewerId && (e.organisationId ?? 'org-scipl') === orgId
        );
        const isAuthenticatedActor = reviewerId === (ctx.employeeId || ctx.userId);
        if (!emp && !isAuthenticatedActor) {
          throw new AppError({
            title: 'Invalid Reviewer',
            status: 400,
            detail: `Designated reviewer '${reviewerId}' for stage '${stage}' is invalid or outside organisation.`,
          });
        }
        if (
          DEV_SIMULATION_POLICY_BOUNDARIES.enforceSeparationOfDuties &&
          reviewerId === recipientEmployeeId
        ) {
          throw new AppError({
            title: 'Separation of Duties Violation',
            status: 400,
            detail: `Assignee '${emp?.name || reviewerId}' cannot be designated reviewer for stage '${stage}'.`,
          });
        }
        const assignments = this.getRoleAssignmentsForEmployee(reviewerId, ctx);
        const eligible = this.isEmployeeEligibleForStage(assignments, stage, template, {
          organisationId: orgId,
          divisionId: scope.divisionId,
          teamId: scope.teamId,
          projectId: scope.projectId,
        });
        if (!eligible) {
          throw new AppError({
            title: 'Ineligible Reviewer',
            status: 400,
            detail: `Designated reviewer '${emp?.name || reviewerId}' lacks required capability or scope for stage '${stage}'.`,
          });
        }
      }
    }

    // Prevent assigning a workflow that has a verification stage with no eligible verifier
    const verificationStages = template.stages.filter((s) =>
      Boolean(template.stageCapabilities?.[s]?.length)
    );
    for (const stage of verificationStages) {
      if (designatedReviewers?.[stage]) continue;
      const eligible = this.getEligibleReviewers(
        {
          workflowTemplateCode: template.code,
          stageCode: stage,
          divisionId: scope.divisionId,
          teamId: scope.teamId,
          projectId: scope.projectId,
          excludeEmployeeId: recipientEmployeeId,
        },
        ctx
      );
      if (eligible.length === 0) {
        throw new AppError({
          title: 'No Eligible Verifier',
          status: 400,
          detail: `Cannot assign workflow '${template.code}': no eligible verifier exists for stage '${stage}'.`,
        });
      }
    }
  }

  public createTask(req: TaskCreateRequest, authContext?: MockAuthContext | null): TaskItem {
    const ctx = this.requireAuthContext(authContext);
    return this.createTaskWithCapabilities(req, ctx, ['tasks.assign']);
  }

  private createTaskWithCapabilities(
    req: TaskCreateRequest,
    ctx: MockAuthContext,
    allowedCapabilities: string[],
    recurrenceMeta?: { scheduleId: string; label: string }
  ): TaskItem {
    const employee = this.validateRecipientForAssignment(req.recipient, ctx, allowedCapabilities);
    const actor = this.getActorIdentity(ctx);

    const effectiveDivisionId = req.recipient.divisionId ?? employee.divisionId;
    if (req.recipient.divisionId) {
      const div = this.divisions.find(
        (d) => d.id === req.recipient.divisionId && (d.organisationId ?? 'org-scipl') === ctx.organisationId
      );
      if (!div) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown divisionId '${req.recipient.divisionId}' in recipient context.`,
        });
      }
    }

    let resolvedTeamId = employee.teamId;
    let resolvedTeamName = employee.teamName;
    if (req.recipient.teamId) {
      const team = this.teams.find(
        (tm) => tm.id === req.recipient.teamId && (tm.organisationId ?? 'org-scipl') === ctx.organisationId
      );
      if (!team) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown teamId '${req.recipient.teamId}' in recipient context.`,
        });
      }
      if (effectiveDivisionId && team.divisionId !== effectiveDivisionId) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Team '${team.name}' (${team.id}) does not belong to division '${effectiveDivisionId}'.`,
        });
      }
      resolvedTeamId = team.id;
      resolvedTeamName = team.name;
    }

    let resolvedProjectId: string | undefined = req.recipient.projectId;
    let resolvedProjectName: string | undefined;
    if (req.recipient.projectId) {
      const project = this.projects.find(
        (p) => p.id === req.recipient.projectId && (p.organisationId ?? 'org-scipl') === ctx.organisationId
      );
      if (!project) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown projectId '${req.recipient.projectId}' in recipient context.`,
        });
      }
      if (effectiveDivisionId && project.divisionId !== effectiveDivisionId) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Project '${project.name}' (${project.id}) does not belong to division '${effectiveDivisionId}'.`,
        });
      }
      resolvedProjectId = project.id;
      resolvedProjectName = project.name;
    }

    const taskType = req.taskType ?? 'general';
    const defaultWorkflowCode = this.getDefaultWorkflowForTaskType(taskType);
    const requestedWorkflowCode = req.workflowTemplateCode ?? defaultWorkflowCode;
    const isWorkflowOverridden =
      (req.taskType !== undefined || req.workflowOverrideReason !== undefined) &&
      Boolean(req.workflowTemplateCode) &&
      req.workflowTemplateCode !== defaultWorkflowCode;
    if (isWorkflowOverridden) {
      if (
        !hasAnyCapability(ctx.roleAssignments, 'tasks.workflow.override', ctx.organisationId) &&
        !hasAnyCapability(ctx.roleAssignments, 'roles.manage', ctx.organisationId)
      ) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Workflow template override requires explicit tasks.workflow.override permission.',
        });
      }
      this.auditLogs.unshift({
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        organisationId: ctx.organisationId!,
        action: 'WORKFLOW_TEMPLATE_OVERRIDDEN',
        actor: ctx.displayName || actor.name,
        actorAccountId: ctx.accountId || ctx.userId,
        actorEmployeeId: actor.id,
        target: `${defaultWorkflowCode} -> ${requestedWorkflowCode} (${req.title})`,
        targetType: 'Config',
        timestampUtc: new Date(this.nowMsProvider()).toISOString(),
        ipAddress: '127.0.0.1',
        status: 'Success',
      });
    }

    const suggestedPriority = this.suggestPriorityForDeadline(req.dueAtUtc);
    const effectivePriority = req.priority ?? suggestedPriority;
    const isPriorityOverridden = Boolean(req.priority) && req.priority !== suggestedPriority;
    if (isPriorityOverridden && req.priorityOverrideReason !== undefined) {
      if (!hasAnyCapability(ctx.roleAssignments, 'tasks.priority.override', ctx.organisationId)) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Manual priority override requires tasks.priority.override permission.',
        });
      }
    }

    const template = getLatestWorkflowTemplate(requestedWorkflowCode);
    this.validateDesignatedReviewers(
      req.designatedReviewers,
      template,
      employee.id,
      {
        divisionId: effectiveDivisionId,
        teamId: resolvedTeamId,
        projectId: resolvedProjectId,
      },
      ctx
    );

    const taskId = `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const verifiedAttachments =
      req.attachmentIds && req.attachmentIds.length > 0
        ? this.resolveAndValidateAttachmentIds(req.attachmentIds, new Set<string>(), taskId, ctx)
        : [];
    const checklistItems: WorkflowChecklistItem[] | undefined = req.checklistItems?.map(
      (label, index) => ({
        id: `chk_${Date.now()}_${index}`,
        label,
        completed: false,
      })
    );
    const rowVersion = `RV_${Date.now()}`;
    const workflowSnapshot: TaskWorkflowSnapshot = {
      taskId,
      organisationId: ctx.organisationId!,
      assignmentBatchId: req.assignmentBatchId ?? null,
      workflowTemplateCode: template.code,
      workflowVersion: template.version,
      currentStageCode: 'assigned',
      priorStageCode: null,
      lifecycleStatus: 'Active',
      executionProgress: 0,
      pendingRequests: {},
      allowedActions: [],
      designatedReviewers: req.designatedReviewers,
      checklistItems,
      checklistIncompleteCount: checklistItems?.length ?? 0,
      openDependenciesCount: 0,
      rowVersion,
      isStageUnresolved: false,
      isProvisionalLegacySnapshot: !req.workflowTemplateCode,
      isCurrentlyReopened: false,
      reopenedCount: 0,
    };

    const newTask: TaskItem = {
      id: taskId,
      organisationId: ctx.organisationId!,
      title: req.title,
      description: req.description,
      status: 'Assigned',
      priority: effectivePriority,
      taskType,
      suggestedPriority,
      isPriorityOverridden,
      priorityOverrideReason: req.priorityOverrideReason,
      isWorkflowOverridden,
      workflowOverrideReason: req.workflowOverrideReason,
      progressPercentage: 0,
      assignedBy: actor,
      assignedTo: {
        id: employee.id,
        name: employee.name,
        designation: employee.designation,
      },
      divisionId: effectiveDivisionId,
      teamId: resolvedTeamId,
      projectId: resolvedProjectId,
      teamName: resolvedTeamName,
      projectName: resolvedProjectName,
      divisionName: employee.divisionName,
      dueAtUtc: req.dueAtUtc,
      assignedAtUtc: new Date().toISOString(),
      estimatedDurationMinutes: req.estimatedDurationMinutes || 60,
      allowedActions: [],
      attachmentsCount: verifiedAttachments.length,
      attachments: verifiedAttachments,
      commentsCount: 0,
      rowVersion,
      recurrenceScheduleId: recurrenceMeta?.scheduleId,
      recurrenceLabel: recurrenceMeta?.label,
      isReopened: false,
      reopenedCount: 0,
      assignmentBatchId: req.assignmentBatchId ?? null,
      workflowSnapshot,
    };
    workflowSnapshot.allowedActions = discoverAllowedWorkflowActions(
      workflowSnapshot,
      this.buildWorkflowActorContext(newTask, ctx),
      DEV_SIMULATION_POLICY_BOUNDARIES
    );
    newTask.allowedActions = this.deriveAllowedActions(newTask, ctx);

    this.tasks.unshift(newTask);

    // Initial timeline
    this.timeline[newTask.id] = [
      {
        id: `tl_${Date.now()}`,
        taskId: newTask.id,
        action: 'Assigned',
        actor,
        timestampUtc: newTask.assignedAtUtc,
        details: `Assigned to ${newTask.assignedTo.name}`,
      },
    ];

    return newTask;
  }

  public bulkCreateTasks(
    req: TaskBulkCreateRequest,
    authContext?: MockAuthContext | null
  ): TaskItem[] {
    const ctx = this.requireAuthContext(authContext);
    const bulkCaps = ['tasks.assign.bulk', 'tasks.assign_bulk', 'tasks.assign'];
    if (
      !hasAnyCapability(ctx.roleAssignments, 'tasks.assign.bulk', ctx.organisationId) &&
      !hasAnyCapability(ctx.roleAssignments, 'tasks.assign_bulk', ctx.organisationId) &&
      !hasAnyCapability(ctx.roleAssignments, 'tasks.assign', ctx.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to assign bulk tasks.',
      });
    }
    // Prevalidate all recipients before creating any task (atomic all-or-nothing)
    for (const rec of req.recipients) {
      this.validateRecipientForAssignment(rec, ctx, bulkCaps);
    }
    const assignmentBatchId = `batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    return req.recipients.map((rec) =>
      this.createTaskWithCapabilities(
        {
          title: req.title,
          description: req.description,
          priority: req.priority,
          dueAtUtc: req.dueAtUtc,
          estimatedDurationMinutes: req.estimatedDurationMinutes,
          attachmentIds: req.attachmentIds,
          assignmentBatchId,
          workflowTemplateCode: req.workflowTemplateCode,
          designatedReviewers: req.designatedReviewers,
          checklistItems: req.checklistItems,
          recipient: rec,
        },
        ctx,
        bulkCaps
      )
    );
  }

  public createRecurringTasks(
    req: RecurringTaskCreateRequest,
    authContext?: MockAuthContext | null
  ): {
    scheduleId: string;
    message: string;
    occurrencesGenerated: number;
    tasks: TaskItem[];
  } {
    const ctx = this.requireAuthContext(authContext);
    if (!req.title?.trim() || !req.recipients || req.recipients.length === 0) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Recurring task title and at least one recipient are required.',
      });
    }
    const template = getLatestWorkflowTemplate(req.workflowTemplateCode ?? 'general');
    // Pre-validate all recipients, team/project ownership, reviewers, and attachments before mutating state
    if (req.attachmentIds && req.attachmentIds.length > 0) {
      this.resolveAndValidateAttachmentIds(req.attachmentIds, new Set<string>(), 'precheck', ctx);
    }
    for (const rec of req.recipients) {
      const emp = this.validateRecipientForAssignment(rec, ctx, ['tasks.assign']);
      const effectiveDivisionId = rec.divisionId ?? emp.divisionId;
      if (rec.teamId) {
        const team = this.teams.find(
          (tm) => tm.id === rec.teamId && (tm.organisationId ?? 'org-scipl') === ctx.organisationId
        );
        if (!team || (effectiveDivisionId && team.divisionId !== effectiveDivisionId)) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Invalid teamId '${rec.teamId}' for recipient '${emp.id}'.`,
          });
        }
      }
      if (rec.projectId) {
        const proj = this.projects.find(
          (p) => p.id === rec.projectId && (p.organisationId ?? 'org-scipl') === ctx.organisationId
        );
        if (!proj || (effectiveDivisionId && proj.divisionId !== effectiveDivisionId)) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Invalid projectId '${rec.projectId}' for recipient '${emp.id}'.`,
          });
        }
      }
      this.validateDesignatedReviewers(
        req.designatedReviewers,
        template,
        emp.id,
        {
          divisionId: effectiveDivisionId,
          teamId: rec.teamId ?? emp.teamId,
          projectId: rec.projectId,
        },
        ctx
      );
    }

    const scheduleId = `sched_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const frequency = req.schedule.frequency === 'Weekdays' ? 'Weekly' : req.schedule.frequency;
    const interval = req.schedule.interval || 1;
    const label = `${req.schedule.frequency} (Active)`;
    const initialOccurrenceKey = 'occ_1';

    const generatedTasks = req.recipients.map((rec) => {
      return this.createTaskWithCapabilities(
        {
          title: `[${req.schedule.frequency}] ${req.title}`,
          description: req.description,
          priority: req.priority,
          dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          estimatedDurationMinutes: req.estimatedDurationMinutes,
          workflowTemplateCode: template.code,
          designatedReviewers: req.designatedReviewers,
          checklistItems: req.checklistItems,
          attachmentIds: req.attachmentIds,
          recipient: rec,
          recurrence: {
            frequency,
            interval,
          },
        },
        ctx,
        ['tasks.assign'],
        { scheduleId, label }
      );
    });

    this.recurrenceSchedules.set(scheduleId, {
      scheduleId,
      organisationId: ctx.organisationId!,
      title: req.title,
      description: req.description,
      priority: req.priority,
      recipients: req.recipients,
      frequency: req.schedule.frequency,
      interval,
      estimatedDurationMinutes: req.estimatedDurationMinutes || 60,
      workflowTemplateCode: template.code,
      workflowVersion: template.version,
      designatedReviewers: req.designatedReviewers,
      checklistItems: req.checklistItems,
      attachmentIds: req.attachmentIds,
      active: true,
      occurrencesGenerated: generatedTasks.length,
      generatedOccurrenceKeys: new Set([initialOccurrenceKey]),
    });

    return {
      scheduleId,
      message: `Recurring schedule activated with ${req.schedule.frequency} cadence. First occurrence dispatched.`,
      occurrencesGenerated: generatedTasks.length,
      tasks: generatedTasks,
    };
  }

  public generateNextRecurringOccurrence(
    scheduleId: string,
    authContext?: MockAuthContext | null,
    occurrenceKey?: string
  ): TaskItem[] {
    const ctx = this.requireAuthContext(authContext);
    const schedule = this.recurrenceSchedules.get(scheduleId);
    if (!schedule || schedule.organisationId !== ctx.organisationId) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Recurrence schedule '${scheduleId}' not found.`,
      });
    }
    if (!schedule.active) {
      throw new AppError({
        title: 'Schedule Stopped',
        status: 409,
        detail: `Recurrence schedule '${scheduleId}' has been stopped and cannot generate new occurrences.`,
      });
    }
    const resolvedKey =
      occurrenceKey?.trim() || `occ_${schedule.generatedOccurrenceKeys.size + 1}`;
    if (schedule.generatedOccurrenceKeys.has(resolvedKey)) {
      throw new AppError({
        title: 'Duplicate Occurrence',
        status: 409,
        detail: `Occurrence '${resolvedKey}' has already been generated for schedule '${scheduleId}'.`,
      });
    }
    const frequency = schedule.frequency === 'Weekdays' ? 'Weekly' : (schedule.frequency as 'Once' | 'Daily' | 'Weekly' | 'Monthly');
    const tasks = schedule.recipients.map((rec) =>
      this.createTaskWithCapabilities(
        {
          title: `[${schedule.frequency}] ${schedule.title}`,
          description: schedule.description,
          priority: schedule.priority,
          dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          estimatedDurationMinutes: schedule.estimatedDurationMinutes,
          workflowTemplateCode: schedule.workflowTemplateCode,
          designatedReviewers: schedule.designatedReviewers,
          checklistItems: schedule.checklistItems,
          attachmentIds: schedule.attachmentIds,
          recipient: rec,
          recurrence: { frequency, interval: schedule.interval },
        },
        ctx,
        ['tasks.assign'],
        { scheduleId, label: `${schedule.frequency} (Active)` }
      )
    );
    schedule.generatedOccurrenceKeys.add(resolvedKey);
    schedule.occurrencesGenerated += tasks.length;
    return tasks;
  }

  private actionIdempotencyCache = new Map<string, { payloadHash: string; task: TaskItem }>();

  public executeTaskAction(
    taskId: string,
    req: TaskActionRequest,
    options?: { ifMatch?: string; idempotencyKey?: string },
    authContext?: MockAuthContext | null
  ): TaskItem {
    const ctx = this.requireAuthContext(authContext);
    const rawTask = this.tasks.find((t) => t.id === taskId);
    if (!rawTask) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Task ${taskId} not found`,
      });
    }

    // Gate D1: Validate action code & actor authorisation BEFORE idempotency cache lookup
    const actorAuth = this.authorizeTaskActionActor(rawTask, req.code, ctx);
    if (!actorAuth.allowed) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: actorAuth.reason || `Action '${req.code}' is not permitted.`,
      });
    }

    const payloadHash = JSON.stringify({
      code: req.code,
      progress: req.progress ?? null,
      reason: req.reason ?? null,
      recipientId: req.recipient?.employeeId ?? null,
      checklistItemId: req.checklistItemId ?? null,
      completed: req.completed ?? null,
      requestedDueAtUtc: req.requestedDueAtUtc ?? null,
      requestId: req.requestId ?? null,
      attachmentId: req.attachment?.id ?? req.attachmentId ?? null,
    });
    const scopedIdemKey = options?.idempotencyKey
      ? `${ctx.organisationId}:${ctx.userId || ctx.employeeId}:${taskId}:${req.code}:${options.idempotencyKey}`
      : null;

    if (scopedIdemKey && this.actionIdempotencyCache.has(scopedIdemKey)) {
      const cached = this.actionIdempotencyCache.get(scopedIdemKey)!;
      if (cached.payloadHash !== payloadHash) {
        throw new AppError({
          title: 'Idempotency Conflict',
          status: 409,
          detail: 'Idempotency key reused with a different action payload.',
        });
      }
      return {
        ...cached.task,
        allowedActions: this.deriveAllowedActions(cached.task, ctx),
      };
    }

    const actor = this.getActorIdentity(ctx);
    const isAuthoritativeCanonical =
      Boolean(rawTask.workflowSnapshot) && !rawTask.workflowSnapshot?.isProvisionalLegacySnapshot;

    if (isAuthoritativeCanonical && rawTask.workflowSnapshot) {
      const canonicalCode = this.resolveCanonicalActionCode(req.code, rawTask.workflowSnapshot);
      const wfActor = this.buildWorkflowActorContext(rawTask, ctx);
      const resolvedAttachmentId = (req.attachment?.id ?? req.attachmentId)?.trim();
      const wfPayload = {
        reason: req.reason,
        progress: req.progress,
        requestedDueAtUtc: req.requestedDueAtUtc,
        existingDueAtUtc: rawTask.dueAtUtc,
        requestId: req.requestId,
        attachmentId: resolvedAttachmentId,
        recipientId: req.recipient?.employeeId,
        checklistItemId: req.checklistItemId,
        completed: req.completed,
      };
      const evalRes = evaluateWorkflowAction({
        snapshot: rawTask.workflowSnapshot,
        actionCode: canonicalCode,
        actor: wfActor,
        mode: 'execution',
        payload: wfPayload,
        ifMatch: options?.ifMatch,
        policies: DEV_SIMULATION_POLICY_BOUNDARIES,
      });
      if (!evalRes.allowed) {
        throw new AppError({
          title:
            evalRes.statusCode === 409
              ? 'Concurrency Conflict'
              : evalRes.statusCode === 428
                ? 'Precondition Required'
                : evalRes.statusCode === 400
                  ? 'Validation Error'
                  : 'Forbidden',
          status: evalRes.statusCode,
          detail: evalRes.reason || `Workflow action '${req.code}' rejected.`,
        });
      }

      if (canonicalCode === 'reassign' && req.recipient?.employeeId) {
        const newEmp = this.validateRecipientForAssignment(req.recipient, ctx, [
          'tasks.reassign',
          'tasks.assign',
        ]);
        rawTask.assignedTo = {
          id: newEmp.id,
          name: newEmp.name,
          designation: newEmp.designation,
        };
        rawTask.divisionName = newEmp.divisionName;
        rawTask.teamName = newEmp.teamName;
        rawTask.projectName = req.recipient.projectId
          ? this.projects.find((p) => p.id === req.recipient?.projectId)?.name ?? rawTask.projectName
          : rawTask.projectName;
      } else if (canonicalCode === 'attach' && resolvedAttachmentId) {
        const existingIds = new Set((rawTask.attachments ?? []).map((a) => a.id));
        const verified = this.resolveAndValidateAttachmentIds(
          [resolvedAttachmentId],
          existingIds,
          taskId,
          ctx
        );
        rawTask.attachments = [...(rawTask.attachments ?? []), ...verified];
        rawTask.attachmentsCount = rawTask.attachments.length;
      } else if (canonicalCode === 'remind') {
        this.notifications.unshift({
          id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          organisationId: rawTask.organisationId ?? ctx.organisationId ?? undefined,
          recipientEmployeeId: rawTask.assignedTo.id,
          type: 'TaskDueSoon',
          title: `Reminder: ${rawTask.title}`,
          body: req.reason?.trim() || `${actor.name} sent a reminder on this task.`,
          entityType: 'Task',
          entityId: taskId,
          createdAtUtc: new Date().toISOString(),
          isRead: false,
          actionable: true,
        });
      } else if (canonicalCode === 'stopRepeat') {
        const stoppedAt = new Date().toISOString();
        rawTask.recurrenceLabel = 'Stopped';
        rawTask.recurrenceStoppedAtUtc = stoppedAt;
        if (rawTask.recurrenceScheduleId) {
          const sched = this.recurrenceSchedules.get(rawTask.recurrenceScheduleId);
          if (sched) {
            sched.active = false;
            sched.stoppedAtUtc = stoppedAt;
            sched.stoppedBy = actor.id;
          }
        }
      } else if (canonicalCode === 'extend' && req.requestedDueAtUtc) {
        rawTask.dueAtUtc = req.requestedDueAtUtc;
      } else if (
        canonicalCode === 'approveExtension' &&
        rawTask.workflowSnapshot.pendingRequests.extensionRequest?.requestedDueAtUtc
      ) {
        rawTask.dueAtUtc =
          rawTask.workflowSnapshot.pendingRequests.extensionRequest.requestedDueAtUtc;
      }

      const nextSnapshot = simulateDevWorkflowTransition({
        snapshot: rawTask.workflowSnapshot,
        actionCode: canonicalCode,
        actor: wfActor,
        mode: 'execution',
        payload: wfPayload,
        ifMatch: options?.ifMatch,
        policies: DEV_SIMULATION_POLICY_BOUNDARIES,
      });

      rawTask.workflowSnapshot = nextSnapshot;
      rawTask.status = this.mapWorkflowStageToLegacyStatus(nextSnapshot);
      rawTask.progressPercentage = nextSnapshot.executionProgress;
      rawTask.isReopened = Boolean(nextSnapshot.isCurrentlyReopened);
      rawTask.reopenedCount = nextSnapshot.reopenedCount ?? 0;
      rawTask.rowVersion = nextSnapshot.rowVersion;
    } else {
      if (!this.isValidTransition(rawTask.status, req.code)) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Action '${req.code}' is not valid when task status is '${rawTask.status}'.`,
        });
      }

      if (options?.ifMatch !== undefined && options.ifMatch !== rawTask.rowVersion) {
        throw new AppError({
          title: 'Concurrency Conflict',
          status: 409,
          detail: `Task rowVersion mismatch: expected ${rawTask.rowVersion}, got ${options.ifMatch}`,
        });
      }

      switch (req.code) {
        case 'start':
          rawTask.status = 'InProgress';
          rawTask.progressPercentage = 10;
          break;
        case 'progress':
          rawTask.progressPercentage = req.progress ?? Math.min(100, rawTask.progressPercentage + 20);
          break;
        case 'block':
          rawTask.status = 'Hold';
          break;
        case 'resume':
          rawTask.status = 'InProgress';
          break;
        case 'submit':
          rawTask.status = 'InReview';
          rawTask.progressPercentage = 100;
          break;
        case 'approveReview':
          rawTask.status = 'QA';
          break;
        case 'rejectReview':
        case 'requestChanges':
          rawTask.status = 'Reopened';
          rawTask.progressPercentage = 75;
          break;
        case 'passQA':
          rawTask.status = 'Closed';
          break;
        case 'failQA':
          rawTask.status = 'Reopened';
          break;
        case 'close':
          rawTask.status = 'Closed';
          break;
        case 'reopen':
          rawTask.status = 'Reopened';
          break;
        case 'reassign': {
          if (!req.recipient?.employeeId) {
            throw new AppError({
              title: 'Invalid Recipient',
              status: 400,
              detail: 'Recipient employeeId is required for reassignment.',
            });
          }
          const newEmp = this.validateRecipientForAssignment(req.recipient, ctx, [
            'tasks.reassign',
            'tasks.assign',
          ]);
          const effectiveDivisionId = req.recipient.divisionId ?? newEmp.divisionId;
          let nextTeamId = newEmp.teamId;
          let nextTeamName = newEmp.teamName;
          if (req.recipient.teamId) {
            const tm = this.teams.find(
              (t) => t.id === req.recipient?.teamId && (t.organisationId ?? 'org-scipl') === ctx.organisationId
            );
            if (!tm || (effectiveDivisionId && tm.divisionId !== effectiveDivisionId)) {
              throw new AppError({
                title: 'Validation Error',
                status: 400,
                detail: `Invalid teamId '${req.recipient.teamId}' for reassignment.`,
              });
            }
            nextTeamId = tm.id;
            nextTeamName = tm.name;
          }
          let nextProjectId = rawTask.projectId;
          let nextProjectName = rawTask.projectName;
          if (req.recipient.projectId) {
            const proj = this.projects.find(
              (p) => p.id === req.recipient?.projectId && (p.organisationId ?? 'org-scipl') === ctx.organisationId
            );
            if (!proj || (effectiveDivisionId && proj.divisionId !== effectiveDivisionId)) {
              throw new AppError({
                title: 'Validation Error',
                status: 400,
                detail: `Invalid projectId '${req.recipient.projectId}' for reassignment.`,
              });
            }
            nextProjectId = proj.id;
            nextProjectName = proj.name;
          }
          rawTask.assignedTo = {
            id: newEmp.id,
            name: newEmp.name,
            designation: newEmp.designation,
          };
          rawTask.divisionId = effectiveDivisionId;
          rawTask.divisionName = newEmp.divisionName;
          rawTask.teamId = nextTeamId;
          rawTask.teamName = nextTeamName;
          rawTask.projectId = nextProjectId;
          rawTask.projectName = nextProjectName;
          break;
        }
      }

      rawTask.allowedActions = this.deriveAllowedActions(rawTask, ctx);
      rawTask.rowVersion = `RV_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (rawTask.workflowSnapshot) {
        rawTask.workflowSnapshot = {
          ...rawTask.workflowSnapshot,
          executionProgress: rawTask.progressPercentage,
          rowVersion: rawTask.rowVersion,
        };
      }
    }

    // Record timeline
    if (!this.timeline[taskId]) {
      this.timeline[taskId] = [];
    }
    this.timeline[taskId].unshift({
      id: `tl_${Date.now()}`,
      taskId,
      action: req.code.toUpperCase(),
      actor,
      timestampUtc: new Date().toISOString(),
      details: req.reason || `Action ${req.code} executed`,
    });

    if (scopedIdemKey) {
      this.actionIdempotencyCache.set(scopedIdemKey, {
        payloadHash,
        task: { ...rawTask },
      });
    }

    return {
      ...rawTask,
      allowedActions: this.deriveAllowedActions(rawTask, ctx),
    };
  }

  public getTaskAttachments(
    taskId: string,
    authContext?: MockAuthContext | null
  ): TaskAttachment[] {
    const task = this.getTask(taskId, authContext);
    if (!task) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
    }
    return task.attachments ?? [];
  }

  public getTimeline(taskId: string, authContext?: MockAuthContext | null): TimelineEvent[] {
    const task = this.getTask(taskId, authContext);
    if (!task) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
    }
    return this.timeline[taskId] || [];
  }

  public getComments(taskId: string, authContext?: MockAuthContext | null): TaskComment[] {
    const task = this.getTask(taskId, authContext);
    if (!task) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
    }
    return this.comments[taskId] || [];
  }

  public addComment(
    taskId: string,
    content: string,
    authContext?: MockAuthContext | null
  ): TaskComment {
    const ctx = this.requireAuthContext(authContext);
    const rawTask = this.tasks.find((t) => t.id === taskId);
    if (!rawTask) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
    }
    if (!this.canViewTask(rawTask, ctx)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Task is outside your authorised scope.',
      });
    }
    const commentCaps = ['tasks.comment', 'tasks.update', 'tasks.write', 'tasks.manage', 'tasks.assign'];
    if (!this.canPerformTaskScopeCapability(rawTask, commentCaps, ctx, true)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing required permission to comment on this task.',
      });
    }
    const author = this.getActorIdentity(ctx);
    const newComment: TaskComment = {
      id: `c_${Date.now()}`,
      taskId,
      author,
      content,
      createdAtUtc: new Date().toISOString(),
    };

    if (!this.comments[taskId]) {
      this.comments[taskId] = [];
    }
    this.comments[taskId].push(newComment);

    const storedTask = this.tasks.find((t) => t.id === taskId);
    if (storedTask) {
      storedTask.commentsCount = this.comments[taskId].length;
    }

    return newComment;
  }

  public paginate<T>(items: T[], cursor?: string, limit: number = 20): CursorPage<T> {
    const offset = cursor ? Math.max(0, parseInt(cursor, 10) || 0) : 0;
    const pageSize = Math.max(1, limit);
    const sliced = items.slice(offset, offset + pageSize);
    const nextOffset = offset + sliced.length;
    return {
      items: sliced,
      nextCursor: nextOffset < items.length ? String(nextOffset) : null,
      asOfUtc: new Date().toISOString(),
    };
  }

  public getDashboardHome(
    period: 'today' | 'week' | 'month' | 'custom' = 'today',
    divisionId?: string,
    authContext?: MockAuthContext | null
  ): DashboardResponse {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const assignments = ctx.roleAssignments;

    const orgDivisions = this.divisions.filter(
      (d) => (d.organisationId ?? 'org-scipl') === orgId
    );
    const canViewOrgDivisions = this.canAccessAny(assignments, ['divisions.view', 'divisions.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    const canViewOrgTeams = this.canAccessAny(assignments, ['teams.view', 'teams.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    const canViewOrgProjects = this.canAccessAny(assignments, ['projects.view', 'projects.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    const canViewOrgAttendance = this.canAccessAny(
      assignments,
      ['attendance.view', 'attendance.read_scope'],
      {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }
    );

    const canViewOrgTasks = this.canAccessAny(assignments, ['tasks.view', 'tasks.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    const scopedDivisions = canViewOrgDivisions
      ? orgDivisions
      : orgDivisions.filter((d) =>
          this.canAccessAny(assignments, ['divisions.view', 'divisions.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: d.id,
          })
        );

    if (divisionId) {
      const targetDiv = orgDivisions.find((d) => d.id === divisionId);
      if (!targetDiv || !scopedDivisions.some((d) => d.id === divisionId)) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Active division filter is outside the authenticated account scope.',
        });
      }
    }

    const selectedDivision = divisionId
      ? scopedDivisions.find((d) => d.id === divisionId)
      : undefined;

    const permittedDivisionIds = new Set(scopedDivisions.map((d) => d.id));

    const orgTeams = this.teams.filter((t) => (t.organisationId ?? 'org-scipl') === orgId);
    const scopedTeams = orgTeams.filter((t) => {
      if (divisionId && t.divisionId !== divisionId) return false;
      if (canViewOrgTeams) return true;
      return (
        this.canAccessAny(assignments, ['teams.view', 'teams.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: t.divisionId,
        }) ||
        this.canAccessAny(assignments, ['teams.view', 'teams.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'team',
          scopeId: t.id,
        })
      );
    });

    const orgProjects = this.projects.filter((p) => (p.organisationId ?? 'org-scipl') === orgId);
    const scopedProjects = orgProjects.filter((p) => {
      if (divisionId && p.divisionId !== divisionId) return false;
      if (canViewOrgProjects) return true;
      return (
        this.canAccessAny(assignments, ['projects.view', 'projects.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: p.divisionId,
        }) ||
        this.canAccessAny(assignments, ['projects.view', 'projects.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'project',
          scopeId: p.id,
        })
      );
    });

    const scopedPeople = this.listEmployees(
      divisionId ? { divisionId } : undefined,
      ctx
    ).slice(0, 6);

    const scopedUrgentTasks = this.listTasks(
      {
        priority: 'Urgent',
        ...(selectedDivision ? { divisionName: selectedDivision.name } : {}),
      },
      ctx
    ).slice(0, 3);

    const allAuthorisedTasks = this.listTasks(
      selectedDivision ? { divisionName: selectedDivision.name } : undefined,
      ctx
    );

    const scopedTaskSummary: TaskKpis = selectedDivision && canViewOrgTasks
      ? selectedDivision.taskKpis
      : {
          total: allAuthorisedTasks.length,
          open: allAuthorisedTasks.filter((t) => t.status !== 'Closed').length,
          closed: allAuthorisedTasks.filter((t) => t.status === 'Closed').length,
          hold: allAuthorisedTasks.filter((t) => t.status === 'Hold').length,
          reopened: allAuthorisedTasks.filter((t) => t.status === 'Reopened').length,
          completionPercentage:
            allAuthorisedTasks.length > 0
              ? Math.round(
                  (allAuthorisedTasks.filter((t) => t.status === 'Closed').length /
                    allAuthorisedTasks.length) *
                    100
                )
              : 0,
        };

    const emptyAttendance: AttendanceKpis = {
      totalRecords: 0,
      uniqueEmployeeCount: 0,
      present: 0,
      late: 0,
      absent: 0,
      leave: 0,
      off: 0,
      unknown: 0,
      unit: 'employees',
    };

    const canViewSelectedDivisionAttendance = Boolean(
      selectedDivision &&
        this.canAccessAny(assignments, ['attendance.view', 'attendance.read_scope'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: selectedDivision.id,
        })
    );

    const scopedAttendanceSummary = selectedDivision
      ? canViewOrgAttendance || canViewSelectedDivisionAttendance
        ? selectedDivision.attendanceKpis
        : emptyAttendance
      : canViewOrgAttendance
      ? this.getAttendanceKpis(ctx)
      : emptyAttendance;

    const scopedPerformers = this.canAccessAny(assignments, ['dashboard.view'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    })
      ? mockPerformerCategories
      : mockPerformerCategories.filter((p) =>
          p.divisionId ? permittedDivisionIds.has(p.divisionId) : false
        );

    const scopedDailySummary: DailySummary = {
      assignedToday: allAuthorisedTasks.filter(
        (t) => new Date(t.assignedAtUtc).toDateString() === new Date().toDateString()
      ).length,
      dueToday: allAuthorisedTasks.filter(
        (t) => new Date(t.dueAtUtc).toDateString() === new Date().toDateString()
      ).length,
      myActions: allAuthorisedTasks.filter(
        (t) => t.status === 'InReview' || t.status === 'QA'
      ).length,
    };

    return {
      period,
      asOfUtc: new Date().toISOString(),
      taskSummary: scopedTaskSummary,
      attendanceSummary: scopedAttendanceSummary,
      dailySummary: scopedDailySummary,
      divisions: scopedDivisions,
      teams: scopedTeams,
      projects: scopedProjects,
      people: scopedPeople,
      needsAttention: scopedUrgentTasks,
      performerCategories: scopedPerformers,
    };
  }

  public getDivisionOverview(
    divisionId: string,
    period: 'today' | 'week' | 'month' | 'custom' = 'today',
    authContext?: MockAuthContext | null
  ): DivisionOverviewResponse {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const resource = this.divisions.find(
      (d) => d.id === divisionId && (d.organisationId ?? 'org-scipl') === orgId
    );
    if (!resource) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Division ${divisionId} not found in your organisation.`,
      });
    }
    const canViewDiv =
      this.canAccessAny(ctx.roleAssignments, ['divisions.view', 'divisions.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['divisions.view', 'divisions.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: resource.id,
      });
    if (!canViewDiv) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to view this division.',
      });
    }

    const canViewTasks =
      this.canAccessAny(ctx.roleAssignments, ['tasks.view', 'tasks.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['tasks.view', 'tasks.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: resource.id,
      });

    const canViewAttendance =
      this.canAccessAny(ctx.roleAssignments, ['attendance.view', 'attendance.read_scope'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['attendance.view', 'attendance.read_scope'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: resource.id,
      });

    const canViewPeople =
      this.canAccessAny(ctx.roleAssignments, ['employees.read', 'employees.view'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['employees.read', 'employees.view'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: resource.id,
      });

    const people = canViewPeople ? this.listEmployees({ divisionId: resource.id }, ctx) : [];
    const teams = this.listTeams({ divisionId: resource.id }, ctx);
    const projects = this.listProjects({ divisionId: resource.id }, ctx);
    const tasks = canViewTasks ? this.listTasks({ divisionId: resource.id }, ctx) : [];
    const leaders = canViewPeople ? people.filter((p) => p.id === resource.leader.id) : [];

    return {
      resource: {
        ...resource,
        taskKpis: canViewTasks
          ? resource.taskKpis
          : { total: 0, open: 0, closed: 0, hold: 0, reopened: 0, completionPercentage: 0 },
        attendanceKpis: canViewAttendance
          ? resource.attendanceKpis
          : {
              totalRecords: 0,
              uniqueEmployeeCount: 0,
              present: 0,
              late: 0,
              absent: 0,
              leave: 0,
              off: 0,
              unknown: 0,
              unit: resource.attendanceKpis.unit,
            },
      },
      period,
      asOfUtc: new Date().toISOString(),
      taskSummary: canViewTasks ? this.getTaskSummary({ divisionId: resource.id }, ctx) : null,
      attendanceSummary: canViewAttendance ? resource.attendanceKpis : null,
      isTasksRestricted: !canViewTasks,
      isAttendanceRestricted: !canViewAttendance,
      leaders,
      people,
      teams,
      projects,
      tasks,
    };
  }

  // Organisation
  public listDivisions(authContext?: MockAuthContext | null): DivisionItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const orgDivs = this.divisions.filter((d) => (d.organisationId ?? 'org-scipl') === orgId);
    const hasOrgDiv = this.canAccessAny(ctx.roleAssignments, ['divisions.view', 'divisions.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });
    if (hasOrgDiv) return orgDivs;
    return orgDivs.filter((d) =>
      this.canAccessAny(ctx.roleAssignments, ['divisions.view', 'divisions.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'division',
        scopeId: d.id,
      })
    );
  }

  public listTeams(
    filters?: { divisionId?: string; query?: string },
    authContext?: MockAuthContext | null
  ): TeamItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const hasOrgTeams = this.canAccessAny(ctx.roleAssignments, ['teams.view', 'teams.read'], {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });
    let list = this.teams.filter((t) => (t.organisationId ?? 'org-scipl') === orgId);
    if (!hasOrgTeams) {
      list = list.filter(
        (t) =>
          this.canAccessAny(ctx.roleAssignments, ['teams.view', 'teams.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: t.divisionId,
          }) ||
          this.canAccessAny(ctx.roleAssignments, ['teams.view', 'teams.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'team',
            scopeId: t.id,
          })
      );
    }
    if (filters?.divisionId) {
      list = list.filter((t) => t.divisionId === filters.divisionId);
    }
    if (filters?.query) {
      const q = filters.query.toLowerCase();
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.divisionName.toLowerCase().includes(q) ||
          t.lead.name.toLowerCase().includes(q)
      );
    }
    return list;
  }

  public listProjects(
    filters?: { divisionId?: string; query?: string },
    authContext?: MockAuthContext | null
  ): ProjectItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const hasOrgProjects = this.canAccessAny(
      ctx.roleAssignments,
      ['projects.view', 'projects.read'],
      {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }
    );
    let list = this.projects.filter((p) => (p.organisationId ?? 'org-scipl') === orgId);
    if (!hasOrgProjects) {
      list = list.filter(
        (p) =>
          this.canAccessAny(ctx.roleAssignments, ['projects.view', 'projects.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: p.divisionId,
          }) ||
          this.canAccessAny(ctx.roleAssignments, ['projects.view', 'projects.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'project',
            scopeId: p.id,
          })
      );
    }
    if (filters?.divisionId) {
      list = list.filter((p) => p.divisionId === filters.divisionId);
    }
    if (filters?.query) {
      const q = filters.query.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.divisionName.toLowerCase().includes(q) ||
          p.manager.name.toLowerCase().includes(q)
      );
    }
    return list;
  }

  public listEmployees(
    filters?: {
      divisionId?: string;
      teamId?: string;
      status?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): EmployeeItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    let list = this.employees.filter((e) => (e.organisationId ?? 'org-scipl') === orgId);
    const empCaps = ['employees.read', 'employees.view'];
    const hasOrgEmployees = this.canAccessAny(ctx.roleAssignments, empCaps, {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    if (!hasOrgEmployees) {
      const empId = ctx.employeeId || ctx.userId;
      const canSelfRead = Boolean(
        empId &&
          this.canAccessAny(ctx.roleAssignments, empCaps, {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'self',
            scopeId: empId,
          })
      );
      const permittedDivisionIds = new Set(
        this.divisions
          .filter(
            (d) =>
              (d.organisationId ?? 'org-scipl') === orgId &&
              this.canAccessAny(ctx.roleAssignments, empCaps, {
                organisationId: orgId,
                activeOrganisationId: orgId,
                scopeType: 'division',
                scopeId: d.id,
              })
          )
          .map((d) => d.id)
      );
      list = list.filter(
        (e) =>
          permittedDivisionIds.has(e.divisionId) ||
          (canSelfRead && e.id === empId)
      );
    }
    if (filters?.divisionId) {
      list = list.filter((e) => e.divisionId === filters.divisionId);
    }
    if (filters?.teamId) {
      list = list.filter((e) => e.teamId === filters.teamId);
    }
    if (filters?.status) {
      list = list.filter((e) => (e.todayAttendance ?? 'Unknown').toLowerCase() === filters.status?.toLowerCase());
    }
    if (filters?.query) {
      const q = filters.query.trim().toLowerCase();
      list = list.filter((e) => {
        const initials = e.name
          .split(' ')
          .map((part) => part[0] ?? '')
          .join('')
          .toLowerCase();
        return (
          e.name.toLowerCase().includes(q) ||
          initials.includes(q) ||
          e.employeeCode.toLowerCase().includes(q) ||
          e.designation.toLowerCase().includes(q) ||
          e.divisionName.toLowerCase().includes(q) ||
          (e.teamName ? e.teamName.toLowerCase().includes(q) : false)
        );
      });
    }
    return list;
  }

  public getEmployee(id: string, authContext?: MockAuthContext | null): EmployeeItem | undefined {
    const allowed = this.listEmployees({}, authContext);
    const emp = allowed.find((e) => e.id === id);
    if (!emp) {
      const exists = this.employees.find((e) => e.id === id);
      if (exists) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Employee record is outside your authorised scope.',
        });
      }
    }
    return emp;
  }

  public getTeam(id: string, authContext?: MockAuthContext | null): TeamItem | undefined {
    const allowed = this.listTeams({}, authContext);
    const team = allowed.find((t) => t.id === id);
    if (!team) {
      const exists = this.teams.find((t) => t.id === id);
      if (exists) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Team record is outside your authorised scope.',
        });
      }
    }
    return team;
  }

  public getProject(id: string, authContext?: MockAuthContext | null): ProjectItem | undefined {
    const allowed = this.listProjects({}, authContext);
    const proj = allowed.find((p) => p.id === id);
    if (!proj) {
      const exists = this.projects.find((p) => p.id === id);
      if (exists) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Project record is outside your authorised scope.',
        });
      }
    }
    return proj;
  }

  public listAuditLogs(authContext?: MockAuthContext | null): AuditLogItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'audit.view', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'admin.audit.view', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Audit view permission (audit.view) required to inspect audit logs.',
      });
    }
    return this.auditLogs.filter((a) => a.organisationId === orgId);
  }

  public listRoleDelegations(authContext?: MockAuthContext | null): RoleDelegationItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'delegations.read', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'delegations.manage', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'admins.manage_delegations', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Delegation read permission (delegations.read or delegations.manage) required.',
      });
    }
    const nowMs = this.nowMsProvider();
    return this.delegations
      .filter((d) => d.organisationId === orgId)
      .map((d) => {
        const startsMs = d.startsAtUtc ? Date.parse(d.startsAtUtc) : 0;
        const endsMs = Date.parse(d.validUntilUtc);
        const withinWindow = (Number.isNaN(startsMs) || startsMs <= nowMs) && endsMs > nowMs;
        return {
          ...d,
          active: d.active && withinWindow && !d.revokedAtUtc,
        };
      });
  }

  private departments: DepartmentItem[] = [
    {
      id: 'dept_civil',
      organisationId: 'org-scipl',
      name: 'Civil Design & Drainage',
      code: 'CIV-DES',
      divisionId: '1',
      divisionName: 'Ward Infrastructure & Civil',
      headEmployeeId: 'emp_1',
      headName: 'Rajesh Sharma',
      isActive: true,
    },
    {
      id: 'dept_water',
      organisationId: 'org-scipl',
      name: 'Water Quality & Metering',
      code: 'WAT-QM',
      divisionId: '2',
      divisionName: 'Water Supply & Quality',
      headEmployeeId: 'emp_2',
      headName: 'Sunita Patil',
      isActive: true,
    },
  ];

  private customRoles: CustomRoleDefinition[] = [
    {
      id: 'role-md',
      organisationId: 'org-scipl',
      code: 'MD',
      name: 'Managing Director',
      description: 'Executive organisation leadership role',
      capabilities: [
        'dashboard.view',
        'tasks.view',
        'tasks.assign',
        'tasks.assign.bulk',
        'tasks.approve',
        'tasks.close',
        'tasks.reopen',
        'divisions.view',
        'divisions.manage',
        'projects.view',
        'projects.manage',
        'teams.view',
        'teams.manage',
        'employees.view',
        'employees.manage',
        'org.units.manage',
        'memberships.manage',
        'attendance.view',
        'roles.read',
        'roles.manage',
        'delegations.read',
        'delegations.manage',
        'audit.view',
        'config.manage',
      ],
      isSystemRole: true,
      isActive: true,
    },
    {
      id: 'role-dm',
      organisationId: 'org-scipl',
      code: 'DIVISION_MANAGER',
      name: 'Division Manager',
      description: 'Scoped division manager',
      capabilities: ['dashboard.view', 'tasks.view', 'tasks.assign', 'tasks.approve', 'divisions.view', 'employees.view', 'attendance.view'],
      isSystemRole: true,
      isActive: true,
    },
    {
      id: 'role-emp',
      organisationId: 'org-scipl',
      code: 'EMPLOYEE',
      name: 'Employee',
      description: 'Standard self-scoped employee access',
      capabilities: ['dashboard.view', 'tasks.view', 'attendance.view'],
      isSystemRole: true,
      isActive: true,
    },
  ];

  private employeeAdminMeta = new Map<
    string,
    {
      isActive: boolean;
      accountId?: string;
      accountStatus: 'Active' | 'Deactivated' | 'None';
      verificationStatus: 'Pending' | 'Verified';
      reportingManagerId?: string;
      divisionIds: string[];
      teamIds: string[];
      projectIds: string[];
    }
  >();

  private auditLogs: AuditLogItem[] = [
    {
      id: 'aud_1',
      organisationId: 'org-scipl',
      action: 'TASK_ASSIGNED',
      actor: 'Ashok Rao (MD)',
      actorEmployeeId: 'emp_1',
      target: 'Task: Monsoon Culvert Desilting (tsk_101)',
      targetType: 'Division',
      timestampUtc: new Date(Date.now() - 3600000).toISOString(),
      ipAddress: '192.168.1.104',
      status: 'SUCCESS',
      isDevFixture: true,
    },
    {
      id: 'aud_2',
      organisationId: 'org-scipl',
      action: 'ROLE_DELEGATION_UPDATED',
      actor: 'Sunita Patil (ED)',
      actorEmployeeId: 'emp_2',
      target: 'Delegation: Ward Operations Lead',
      targetType: 'Delegation',
      timestampUtc: new Date(Date.now() - 86400000).toISOString(),
      ipAddress: '192.168.1.112',
      status: 'SUCCESS',
      isDevFixture: true,
    },
  ];

  private delegations: RoleDelegationItem[] = [
    {
      id: 'del_1',
      organisationId: 'org-scipl',
      delegatorId: 'emp_1',
      delegatorName: 'Rajesh Sharma',
      delegateeId: 'emp_10',
      delegateeName: 'Vikas Jadhav',
      scope: 'Ward Infrastructure & Civil',
      scopeType: 'division',
      scopeId: '1',
      role: 'Acting Chief Engineer',
      delegatedCapabilities: ['tasks.view', 'tasks.approve'],
      startsAtUtc: new Date(Date.now() - 86400000).toISOString(),
      validUntilUtc: new Date(Date.now() + 7 * 86400000).toISOString(),
      active: true,
    },
    {
      id: 'del_2',
      organisationId: 'org-scipl',
      delegatorId: 'emp_2',
      delegatorName: 'Sunita Patil',
      delegateeId: 'emp_11',
      delegateeName: 'Snehal Deshmukh',
      scope: 'Water Supply & Quality',
      scopeType: 'division',
      scopeId: '2',
      role: 'Acting Technical Director',
      delegatedCapabilities: ['tasks.view', 'tasks.assign'],
      startsAtUtc: new Date(Date.now() - 86400000).toISOString(),
      validUntilUtc: new Date(Date.now() + 14 * 86400000).toISOString(),
      active: true,
    },
  ];

  private appConfigs = new Map<string, AppConfigSettings>([
    [
      'org-scipl',
      {
        organisationId: 'org-scipl',
        organisationName: 'Sthapatya Consultant (I) Pvt. Ltd.',
        timeZone: 'Asia/Kolkata',
        defaultLanguage: 'en',
        requireBiometricForApprovals: false,
        allowOfflineTaskDrafts: true,
        updatedAtUtc: new Date(Date.now() - 86400000).toISOString(),
        updatedBy: 'System Default',
      },
    ],
  ]);

  private appendAuditLog(
    ctx: MockAuthContext,
    action: string,
    target: string,
    targetType: AuditLogItem['targetType'],
    targetId?: string
  ): void {
    const actor = this.getActorIdentity(ctx);
    this.auditLogs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      organisationId: ctx.organisationId!,
      action,
      actor: `${actor.name} (${actor.id})`,
      actorAccountId: ctx.accountId || ctx.userId,
      actorEmployeeId: actor.id,
      target,
      targetType,
      targetId,
      timestampUtc: new Date().toISOString(),
      ipAddress: '127.0.0.1',
      status: 'SUCCESS',
      isDevFixture: false,
    });
  }

  private permissionGenerationCounter = 1;

  private getActiveNonDelegatedRoles(employeeId: string, orgId: string): ScopedRoleAssignment[] {
    const base = this.employeeRoleAssignments.get(employeeId) ?? [];
    return base.filter((a) => {
      const roleDef = this.customRoles.find(
        (r) => r.organisationId === orgId && (r.id === a.roleId || r.code === a.roleCode)
      );
      return roleDef ? roleDef.isActive : true;
    });
  }

  private getEffectiveRoleAssignmentsForEmployee(
    employeeId: string,
    orgId: string
  ): ScopedRoleAssignment[] {
    const activeRoles = this.getActiveNonDelegatedRoles(employeeId, orgId);

    const nowMs = this.nowMsProvider();
    const activeDelegations = this.delegations
      .filter((d) => {
        if (d.organisationId !== orgId || d.delegateeId !== employeeId) return false;
        if (!d.active || d.revokedAtUtc) return false;
        const startsMs = d.startsAtUtc ? Date.parse(d.startsAtUtc) : 0;
        const endsMs = Date.parse(d.validUntilUtc);
        if (!((Number.isNaN(startsMs) || startsMs <= nowMs) && endsMs > nowMs)) {
          return false;
        }
        const delegatorMeta = this.employeeAdminMeta.get(d.delegatorId);
        if (
          delegatorMeta &&
          (!delegatorMeta.isActive || delegatorMeta.accountStatus === 'Deactivated')
        ) {
          return false;
        }
        if (this.liveAuthorityManagedEmployees.has(d.delegatorId)) {
          const delegatorRoles = this.getActiveNonDelegatedRoles(d.delegatorId, orgId);
          const delegatorCtx: MockAuthContext = {
            organisationId: orgId,
            employeeId: d.delegatorId,
            roleAssignments: delegatorRoles,
            memberships: null,
          };
          const scopeType = d.scopeType ?? 'division';
          const scopeId = d.scopeId ?? '1';
          const caps = d.delegatedCapabilities ?? [];
          if (
            !caps.every((cap) =>
              this.canActorGrantCapabilityAtScope(delegatorCtx, cap, scopeType, scopeId)
            )
          ) {
            return false;
          }
        }
        return true;
      })
      .map(
        (d): ScopedRoleAssignment => ({
          roleId: d.id,
          roleCode: `DELEGATED_${d.id}`,
          roleName: d.role,
          scopeType: d.scopeType ?? 'division',
          scopeId: d.scopeId ?? '1',
          capabilities: d.delegatedCapabilities ?? [],
        })
      );

    return [...activeRoles, ...activeDelegations];
  }

  private validateTargetScope(
    scopeType: string,
    scopeId: string,
    targetEmployeeId: string,
    orgId: string
  ): void {
    const validTypes = new Set(['organisation', 'division', 'team', 'project', 'self']);
    if (!validTypes.has(scopeType)) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Invalid scopeType '${scopeType}'.`,
      });
    }
    const trimmedScopeId = scopeId?.trim();
    if (!trimmedScopeId) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'scopeId is required.',
      });
    }
    if (scopeType === 'organisation' && trimmedScopeId !== orgId) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Cross-organisation scope assignment is prohibited.',
      });
    }
    if (scopeType === 'self' && trimmedScopeId !== targetEmployeeId) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Self-scope identifier '${trimmedScopeId}' must match target employee '${targetEmployeeId}'.`,
      });
    }
    if (scopeType === 'division') {
      const divExists = this.divisions.some(
        (d) => d.id === trimmedScopeId && d.organisationId === orgId
      );
      if (!divExists) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown division scope '${trimmedScopeId}'.`,
        });
      }
    }
    if (scopeType === 'team') {
      const teamExists = this.teams.some(
        (t) => t.id === trimmedScopeId && t.organisationId === orgId
      );
      if (!teamExists) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown team scope '${trimmedScopeId}'.`,
        });
      }
    }
    if (scopeType === 'project') {
      const projExists = this.projects.some(
        (p) => p.id === trimmedScopeId && p.organisationId === orgId
      );
      if (!projExists) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown project scope '${trimmedScopeId}'.`,
        });
      }
    }
  }

  private canActorGrantCapabilityAtScope(
    ctx: MockAuthContext,
    capability: string,
    targetScopeType: 'organisation' | 'division' | 'team' | 'project' | 'self',
    targetScopeId: string
  ): boolean {
    const orgId = ctx.organisationId!;
    if (
      this.canAccessAny(ctx.roleAssignments, [capability], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      })
    ) {
      return true;
    }
    if (targetScopeType === 'organisation') {
      return false;
    }
    if (
      this.canAccessAny(ctx.roleAssignments, [capability], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: targetScopeType,
        scopeId: targetScopeId,
      })
    ) {
      return true;
    }
    if (targetScopeType === 'team') {
      const team = this.teams.find((t) => t.id === targetScopeId && t.organisationId === orgId);
      if (team) {
        return this.canAccessAny(ctx.roleAssignments, [capability], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: team.divisionId,
        });
      }
    }
    if (targetScopeType === 'project') {
      const proj = this.projects.find((p) => p.id === targetScopeId && p.organisationId === orgId);
      if (proj) {
        return this.canAccessAny(ctx.roleAssignments, [capability], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: proj.divisionId,
        });
      }
    }
    return false;
  }

  private requireScopedAdminCapability(
    ctx: MockAuthContext,
    capability: string,
    targetScopeType: 'organisation' | 'division' | 'team' | 'project' | 'self',
    targetScopeId: string
  ): void {
    if (!this.canActorGrantCapabilityAtScope(ctx, capability, targetScopeType, targetScopeId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Missing '${capability}' authority for scope '${targetScopeType}:${targetScopeId}': exceeds your scoped grant authority.`,
      });
    }
  }

  public getActorGrantableScopeCatalog(authContext?: MockAuthContext | null): {
    grantableCapabilities: string[];
    hasOrganisationScope: boolean;
    divisions: Array<{ id: string; name: string }>;
  } {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const caps = new Set<string>();
    let hasOrgScope = false;
    for (const r of ctx.roleAssignments) {
      if (r.scopeType === 'organisation' && r.scopeId === orgId) {
        hasOrgScope = true;
      }
      for (const c of r.capabilities) {
        caps.add(c);
      }
    }
    const authorisedDivs = this.divisions
      .filter(
        (d) =>
          d.organisationId === orgId &&
          (hasOrgScope ||
            ctx.roleAssignments.some(
              (r) => r.scopeType === 'division' && r.scopeId === d.id
            ))
      )
      .map((d) => ({ id: d.id, name: d.name }));
    return {
      grantableCapabilities: Array.from(caps),
      hasOrganisationScope: hasOrgScope,
      divisions: authorisedDivs,
    };
  }

  public authenticateMockIdentity(phoneOrAccountId: string): UnifiedUserProfile {
    if (!__DEV__) {
      throw new Error('Mock profiles are not available in release builds');
    }
    const trimmed = phoneOrAccountId?.trim();
    if (!trimmed) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Phone or account identity is required.',
      });
    }
    const cleanDigits = trimmed.replace(/\D/g, '');
    // Check live onboarded/administered employees first
    const liveEmp = this.employees.find((e) => {
      const meta = this.employeeAdminMeta.get(e.id);
      if (meta?.accountId === trimmed || e.id === trimmed) return true;
      if (!e.phone) return false;
      if (e.phone === trimmed) return true;
      const eDigits = e.phone.replace(/\D/g, '');
      return cleanDigits.length >= 10 && eDigits.length >= 10 && eDigits.slice(-10) === cleanDigits.slice(-10);
    });
    if (liveEmp) {
      const meta = this.employeeAdminMeta.get(liveEmp.id);
      if (meta && (meta.accountStatus === 'None' || !meta.accountId)) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Employee does not have an active application account.',
        });
      }
      if (meta && (!meta.isActive || meta.accountStatus === 'Deactivated')) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'This employee account has been deactivated.',
        });
      }
      this.liveAuthorityManagedEmployees.add(liveEmp.id);
      const orgId = liveEmp.organisationId ?? 'org-scipl';
      const assignments = this.getEffectiveRoleAssignmentsForEmployee(liveEmp.id, orgId);
      const effectiveCapabilities = Array.from(new Set(assignments.flatMap((a) => a.capabilities)));
      const divisionIds =
        meta?.divisionIds && meta.divisionIds.length > 0
          ? meta.divisionIds
          : liveEmp.divisionIds && liveEmp.divisionIds.length > 0
            ? liveEmp.divisionIds
            : liveEmp.divisionId
              ? [liveEmp.divisionId]
              : [];
      const teamIds =
        meta?.teamIds && meta.teamIds.length > 0
          ? meta.teamIds
          : liveEmp.teamIds && liveEmp.teamIds.length > 0
            ? liveEmp.teamIds
            : liveEmp.teamId
              ? [liveEmp.teamId]
              : [];
      return {
        accountId: meta?.accountId ?? `acc_${liveEmp.id}`,
        employeeId: liveEmp.id,
        organisationId: orgId,
        displayName: liveEmp.name,
        designation: liveEmp.designation,
        phone: liveEmp.phone,
        roleAssignments: assignments,
        memberships: {
          organisationId: orgId,
          divisionIds,
          teamIds,
          projectIds: meta?.projectIds ?? liveEmp.projectIds ?? [],
        },
        effectiveCapabilities,
        permissionVersion: `v${this.permissionGenerationCounter}`,
      };
    }

    const { getMockProfileForIdentity } = require('@/core/auth/mockProfiles.dev') as typeof import('@/core/auth/mockProfiles.dev');
    const seeded = getMockProfileForIdentity(trimmed);
    if (!seeded) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Unknown mock identity for OTP verification',
      });
    }
    return this.buildLiveProfileFromSeed(seeded);
  }

  public getLiveProfileForAccount(accountId: string): UnifiedUserProfile {
    const trimmed = accountId?.trim();
    if (!trimmed) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Unknown or unauthenticated mock identity',
      });
    }
    const liveEmp = this.employees.find((e) => {
      const meta = this.employeeAdminMeta.get(e.id);
      return meta?.accountId === trimmed || e.id === trimmed;
    });
    if (liveEmp) {
      const meta = this.employeeAdminMeta.get(liveEmp.id);
      if (meta && (meta.accountStatus === 'None' || !meta.accountId)) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Employee does not have an active application account.',
        });
      }
      if (meta && (!meta.isActive || meta.accountStatus === 'Deactivated')) {
        throw new AppError({
          title: 'Unauthorized',
          status: 401,
          detail: 'Account has been deactivated.',
        });
      }
      this.liveAuthorityManagedEmployees.add(liveEmp.id);
      const orgId = liveEmp.organisationId ?? 'org-scipl';
      const assignments = this.getEffectiveRoleAssignmentsForEmployee(liveEmp.id, orgId);
      const effectiveCapabilities = Array.from(new Set(assignments.flatMap((a) => a.capabilities)));
      const divisionIds =
        meta?.divisionIds && meta.divisionIds.length > 0
          ? meta.divisionIds
          : liveEmp.divisionIds && liveEmp.divisionIds.length > 0
            ? liveEmp.divisionIds
            : liveEmp.divisionId
              ? [liveEmp.divisionId]
              : [];
      const teamIds =
        meta?.teamIds && meta.teamIds.length > 0
          ? meta.teamIds
          : liveEmp.teamIds && liveEmp.teamIds.length > 0
            ? liveEmp.teamIds
            : liveEmp.teamId
              ? [liveEmp.teamId]
              : [];
      return {
        accountId: meta?.accountId ?? `acc_${liveEmp.id}`,
        employeeId: liveEmp.id,
        organisationId: orgId,
        displayName: liveEmp.name,
        designation: liveEmp.designation,
        phone: liveEmp.phone,
        roleAssignments: assignments,
        memberships: {
          organisationId: orgId,
          divisionIds,
          teamIds,
          projectIds: meta?.projectIds ?? liveEmp.projectIds ?? [],
        },
        effectiveCapabilities,
        permissionVersion: `v${this.permissionGenerationCounter}`,
      };
    }

    const { getMockProfileForIdentity } = require('@/core/auth/mockProfiles.dev') as typeof import('@/core/auth/mockProfiles.dev');
    const seeded = getMockProfileForIdentity(trimmed);
    if (!seeded) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Unknown or unauthenticated mock identity',
      });
    }
    return this.buildLiveProfileFromSeed(seeded);
  }

  private buildLiveProfileFromSeed(seeded: UnifiedUserProfile): UnifiedUserProfile {
    const meta = this.employeeAdminMeta.get(seeded.employeeId);
    if (meta && (!meta.isActive || meta.accountStatus === 'Deactivated')) {
      throw new AppError({
        title: 'Unauthorized',
        status: 401,
        detail: 'Account has been deactivated.',
      });
    }
    const hasAdminEdits = this.employeeRoleAssignments.has(seeded.employeeId);
    const rawAssignments = hasAdminEdits
      ? this.getEffectiveRoleAssignmentsForEmployee(seeded.employeeId, seeded.organisationId)
      : [...seeded.roleAssignments, ...this.getEffectiveRoleAssignmentsForEmployee(seeded.employeeId, seeded.organisationId).filter((a) => a.roleCode.startsWith('DELEGATED_'))];
    const effectiveCapabilities = Array.from(
      new Set(rawAssignments.flatMap((a) => a.capabilities))
    );
    return {
      ...seeded,
      roleAssignments: rawAssignments,
      effectiveCapabilities,
      permissionVersion: `v${this.permissionGenerationCounter}-${seeded.employeeId}`,
    };
  }

  public listAdminDepartments(authContext?: MockAuthContext | null): DepartmentItem[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'org.units.manage', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'divisions.view', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'divisions.read', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing org.units.manage or divisions.view capability.',
      });
    }
    return this.departments.filter((d) => d.organisationId === orgId);
  }

  public upsertOrgUnit(
    req: AdminOrgUnitUpsertRequest,
    authContext?: MockAuthContext | null
  ): { unitType: string; id: string; name: string } {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const unitCapMap: Record<AdminOrgUnitUpsertRequest['unitType'], string[]> = {
      division: ['org.units.manage', 'divisions.manage'],
      department: ['org.units.manage', 'departments.manage'],
      team: ['org.units.manage', 'teams.manage'],
      project: ['org.units.manage', 'projects.manage'],
    };
    const allowed = unitCapMap[req.unitType].some((c) =>
      hasAnyCapability(ctx.roleAssignments, c, orgId)
    );
    if (!allowed) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Missing required permission to manage ${req.unitType}s.`,
      });
    }
    const trimmedName = req.name?.trim();
    if (!trimmedName) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `${req.unitType} name is required.`,
      });
    }

    if (req.unitType === 'division') {
      const code = (req.code || trimmedName.slice(0, 4)).trim().toUpperCase();
      const dup = this.divisions.find(
        (d) =>
          (d.organisationId ?? 'org-scipl') === orgId &&
          d.id !== req.id &&
          (d.code.toLowerCase() === code.toLowerCase() || d.name.toLowerCase() === trimmedName.toLowerCase())
      );
      if (dup) {
        throw new AppError({
          title: 'Conflict',
          status: 409,
          detail: `Division '${trimmedName}' (${code}) already exists.`,
        });
      }
      const leaderEmp = req.leaderId
        ? this.employees.find((e) => e.id === req.leaderId && (e.organisationId ?? 'org-scipl') === orgId)
        : undefined;
      if (req.id) {
        const existing = this.divisions.find(
          (d) => d.id === req.id && (d.organisationId ?? 'org-scipl') === orgId
        );
        if (!existing) {
          throw new AppError({ title: 'Not Found', status: 404, detail: `Division '${req.id}' not found.` });
        }
        existing.name = trimmedName;
        existing.code = code;
        if (leaderEmp) {
          existing.leader = { id: leaderEmp.id, name: leaderEmp.name, designation: leaderEmp.designation };
        }
        this.appendAuditLog(ctx, 'ORG_DIVISION_UPDATED', `${existing.name} (${existing.id})`, 'Division', existing.id);
        return { unitType: 'division', id: existing.id, name: existing.name };
      }
      const id = `div_${Date.now()}`;
      const created: DivisionItem = {
        id,
        organisationId: orgId,
        name: trimmedName,
        code,
        peopleCount: 0,
        teamsCount: 0,
        projectsCount: 0,
        leader: leaderEmp
          ? { id: leaderEmp.id, name: leaderEmp.name, designation: leaderEmp.designation }
          : { id: ctx.employeeId || 'emp_1', name: ctx.displayName || 'Director', designation: 'Director' },
        taskKpis: { total: 0, open: 0, closed: 0, hold: 0, reopened: 0, completionPercentage: 0 },
        attendanceKpis: {
          totalRecords: 0,
          uniqueEmployeeCount: 0,
          present: 0,
          late: 0,
          absent: 0,
          leave: 0,
          off: 0,
          unknown: 0,
          unit: 'employees',
        },
      };
      this.divisions.push(created);
      this.appendAuditLog(ctx, 'ORG_DIVISION_CREATED', `${created.name} (${created.id})`, 'Division', created.id);
      return { unitType: 'division', id: created.id, name: created.name };
    }

    if (!req.divisionId) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Parent divisionId is required for ${req.unitType}.`,
      });
    }
    const parentDiv = this.divisions.find(
      (d) => d.id === req.divisionId && (d.organisationId ?? 'org-scipl') === orgId
    );
    if (!parentDiv) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Unknown parent divisionId '${req.divisionId}' in organisation.`,
      });
    }

    if (req.unitType === 'department') {
      const code = (req.code || trimmedName.slice(0, 6)).trim().toUpperCase();
      const dup = this.departments.find(
        (d) => d.organisationId === orgId && d.id !== req.id && d.code.toLowerCase() === code.toLowerCase()
      );
      if (dup) {
        throw new AppError({ title: 'Conflict', status: 409, detail: `Department code '${code}' already exists.` });
      }
      const head = req.leaderId
        ? this.employees.find((e) => e.id === req.leaderId && (e.organisationId ?? 'org-scipl') === orgId)
        : undefined;
      if (req.id) {
        const existing = this.departments.find((d) => d.id === req.id && d.organisationId === orgId);
        if (!existing) {
          throw new AppError({ title: 'Not Found', status: 404, detail: `Department '${req.id}' not found.` });
        }
        existing.name = trimmedName;
        existing.code = code;
        existing.divisionId = parentDiv.id;
        existing.divisionName = parentDiv.name;
        if (typeof req.isActive === 'boolean') existing.isActive = req.isActive;
        if (head) {
          existing.headEmployeeId = head.id;
          existing.headName = head.name;
        }
        this.appendAuditLog(ctx, 'ORG_DEPARTMENT_UPDATED', `${existing.name} (${existing.id})`, 'Department', existing.id);
        return { unitType: 'department', id: existing.id, name: existing.name };
      }
      const id = `dept_${Date.now()}`;
      this.departments.push({
        id,
        organisationId: orgId,
        name: trimmedName,
        code,
        divisionId: parentDiv.id,
        divisionName: parentDiv.name,
        headEmployeeId: head?.id,
        headName: head?.name,
        isActive: req.isActive ?? true,
      });
      this.appendAuditLog(ctx, 'ORG_DEPARTMENT_CREATED', `${trimmedName} (${id})`, 'Department', id);
      return { unitType: 'department', id, name: trimmedName };
    }

    if (req.unitType === 'team') {
      const leadEmp = req.leaderId
        ? this.employees.find((e) => e.id === req.leaderId && (e.organisationId ?? 'org-scipl') === orgId)
        : undefined;
      if (req.id) {
        const existing = this.teams.find(
          (t) => t.id === req.id && (t.organisationId ?? 'org-scipl') === orgId
        );
        if (!existing) {
          throw new AppError({ title: 'Not Found', status: 404, detail: `Team '${req.id}' not found.` });
        }
        existing.name = trimmedName;
        existing.divisionId = parentDiv.id;
        existing.divisionName = parentDiv.name;
        if (leadEmp) {
          existing.lead = { id: leadEmp.id, name: leadEmp.name, designation: leadEmp.designation };
        }
        this.appendAuditLog(ctx, 'ORG_TEAM_UPDATED', `${existing.name} (${existing.id})`, 'Team', existing.id);
        return { unitType: 'team', id: existing.id, name: existing.name };
      }
      const id = `team_${Date.now()}`;
      this.teams.push({
        id,
        organisationId: orgId,
        name: trimmedName,
        divisionId: parentDiv.id,
        divisionName: parentDiv.name,
        lead: leadEmp
          ? { id: leadEmp.id, name: leadEmp.name, designation: leadEmp.designation }
          : parentDiv.leader,
        memberCount: 0,
        openTasksCount: 0,
      });
      this.appendAuditLog(ctx, 'ORG_TEAM_CREATED', `${trimmedName} (${id})`, 'Team', id);
      return { unitType: 'team', id, name: trimmedName };
    }

    // project
    const mgrEmp = req.leaderId
      ? this.employees.find((e) => e.id === req.leaderId && (e.organisationId ?? 'org-scipl') === orgId)
      : undefined;
    if (req.id) {
      const existing = this.projects.find(
        (p) => p.id === req.id && (p.organisationId ?? 'org-scipl') === orgId
      );
      if (!existing) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Project '${req.id}' not found.` });
      }
      existing.name = trimmedName;
      existing.divisionId = parentDiv.id;
      existing.divisionName = parentDiv.name;
      if (mgrEmp) {
        existing.manager = { id: mgrEmp.id, name: mgrEmp.name, designation: mgrEmp.designation };
      }
      this.appendAuditLog(ctx, 'ORG_PROJECT_UPDATED', `${existing.name} (${existing.id})`, 'Project', existing.id);
      return { unitType: 'project', id: existing.id, name: existing.name };
    }
    const id = `proj_${Date.now()}`;
    this.projects.push({
      id,
      organisationId: orgId,
      name: trimmedName,
      divisionId: parentDiv.id,
      divisionName: parentDiv.name,
      manager: mgrEmp
        ? { id: mgrEmp.id, name: mgrEmp.name, designation: mgrEmp.designation }
        : parentDiv.leader,
      memberCount: 0,
      completionPercentage: 0,
    });
    this.appendAuditLog(ctx, 'ORG_PROJECT_CREATED', `${trimmedName} (${id})`, 'Project', id);
    return { unitType: 'project', id, name: trimmedName };
  }

  public deleteOrgUnit(
    unitType: AdminOrgUnitUpsertRequest['unitType'],
    id: string,
    authContext?: MockAuthContext | null
  ): { deleted: true } {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'org.units.manage', orgId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing org.units.manage permission.',
      });
    }
    const hasActiveTaskRef = this.tasks.some((t) => {
      if (t.organisationId !== orgId) return false;
      if (unitType === 'division') return t.divisionId === id;
      if (unitType === 'team') return t.teamId === id;
      if (unitType === 'project') return t.projectId === id;
      return false;
    });
    const hasEmployeeRef = this.employees.some((e) => {
      if (e.organisationId !== orgId) return false;
      if (unitType === 'division') return e.divisionId === id;
      if (unitType === 'team') return e.teamId === id;
      if (unitType === 'project') return this.employeeAdminMeta.get(e.id)?.projectIds?.includes(id) ?? false;
      return false;
    });
    const hasRecurrenceRef = Array.from(this.recurrenceSchedules.values()).some((s) => {
      if (s.organisationId !== orgId) return false;
      return s.recipients.some(
        (r) =>
          (unitType === 'division' && r.divisionId === id) ||
          (unitType === 'team' && r.teamId === id) ||
          (unitType === 'project' && r.projectId === id)
      );
    });
    const hasAttendanceRef = this.attendanceRecords.some((a) => {
      if (a.organisationId !== orgId) return false;
      if (unitType === 'division') return a.divisionId === id;
      if (unitType === 'team') return a.teamId === id;
      if (unitType === 'project') return a.projectId === id;
      return false;
    });
    const hasRoleScopeRef = Array.from(this.employeeRoleAssignments.values()).some((list) =>
      list.some((r) => r.scopeType === unitType && r.scopeId === id)
    );
    const hasDelegationRef = this.delegations.some(
      (d) => d.organisationId === orgId && d.scopeType === unitType && d.scopeId === id
    );
    if (
      hasActiveTaskRef ||
      hasEmployeeRef ||
      hasRecurrenceRef ||
      hasAttendanceRef ||
      hasRoleScopeRef ||
      hasDelegationRef
    ) {
      throw new AppError({
        title: 'Conflict',
        status: 409,
        detail: `Cannot delete ${unitType} '${id}' because it is referenced by active or historical records.`,
      });
    }
    if (unitType === 'division') {
      const hasChildren =
        this.teams.some((t) => t.divisionId === id && t.organisationId === orgId) ||
        this.projects.some((p) => p.divisionId === id && p.organisationId === orgId) ||
        this.departments.some((d) => d.divisionId === id && d.organisationId === orgId);
      if (hasChildren) {
        throw new AppError({
          title: 'Conflict',
          status: 409,
          detail: `Cannot delete division '${id}' while departments, teams, or projects belong to it.`,
        });
      }
      this.divisions = this.divisions.filter((d) => !(d.id === id && d.organisationId === orgId));
    } else if (unitType === 'department') {
      this.departments = this.departments.filter((d) => !(d.id === id && d.organisationId === orgId));
    } else if (unitType === 'team') {
      this.teams = this.teams.filter((t) => !(t.id === id && t.organisationId === orgId));
    } else if (unitType === 'project') {
      this.projects = this.projects.filter((p) => !(p.id === id && p.organisationId === orgId));
    }
    this.appendAuditLog(ctx, 'ORG_UNIT_DELETED', `${unitType}:${id}`, 'Division', id);
    return { deleted: true };
  }

  public listAdminEmployees(authContext?: MockAuthContext | null): AdminEmployeeRecord[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'employees.manage', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'employees.view', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'employees.read', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing employees.manage or employees.view permission.',
      });
    }
    return this.employees
      .filter((e) => (e.organisationId ?? 'org-scipl') === orgId)
      .map((e) => {
        const meta = this.employeeAdminMeta.get(e.id);
        const mgr = meta?.reportingManagerId
          ? this.employees.find((m) => m.id === meta.reportingManagerId)
          : undefined;
        return {
          id: e.id,
          organisationId: e.organisationId ?? 'org-scipl',
          employeeCode: e.employeeCode,
          name: e.name,
          designation: e.designation,
          phone: e.phone,
          email: e.email,
          divisionId: e.divisionId,
          divisionName: e.divisionName,
          divisionIds: meta?.divisionIds ?? e.divisionIds ?? (e.divisionId ? [e.divisionId] : []),
          teamId: e.teamId,
          teamName: e.teamName,
          teamIds: meta?.teamIds ?? e.teamIds ?? (e.teamId ? [e.teamId] : []),
          projectIds: meta?.projectIds ?? e.projectIds ?? [],
          reportingManagerId: meta?.reportingManagerId,
          reportingManagerName: mgr?.name,
          isActive: meta?.isActive ?? true,
          accountId: meta?.accountId ?? `acc_${e.id}`,
          accountStatus: meta?.accountStatus ?? 'Active',
          verificationStatus: meta?.verificationStatus ?? 'Verified',
        };
      });
  }

  public onboardEmployee(
    req: AdminEmployeeOnboardRequest,
    authContext?: MockAuthContext | null
  ): AdminEmployeeRecord {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'employees.manage', orgId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing employees.manage permission to onboard employees.',
      });
    }
    const code = req.employeeCode?.trim().toUpperCase();
    const name = req.name?.trim();
    const phone = req.phone?.trim();
    if (!code || !name || !phone || !req.divisionId) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'employeeCode, name, phone, and divisionId are required.',
      });
    }
    const dupCode = this.employees.find(
      (e) => (e.organisationId ?? 'org-scipl') === orgId && e.employeeCode.toUpperCase() === code
    );
    if (dupCode) {
      throw new AppError({
        title: 'Conflict',
        status: 409,
        detail: `Employee code '${code}' already exists in this organisation.`,
      });
    }
    const dupPhone = this.employees.find(
      (e) => (e.organisationId ?? 'org-scipl') === orgId && e.phone === phone
    );
    if (dupPhone) {
      throw new AppError({
        title: 'Conflict',
        status: 409,
        detail: `Phone '${phone}' is already registered to another employee.`,
      });
    }
    const div = this.divisions.find(
      (d) => d.id === req.divisionId && (d.organisationId ?? 'org-scipl') === orgId
    );
    if (!div) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Unknown divisionId '${req.divisionId}'.`,
      });
    }
    const divisionIds = Array.from(
      new Set(
        req.divisionIds && req.divisionIds.length > 0 ? req.divisionIds : [div.id]
      )
    );
    for (const dId of divisionIds) {
      if (!this.divisions.some((d) => d.id === dId && d.organisationId === orgId)) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown divisionId '${dId}' in memberships.`,
        });
      }
    }
    this.requireScopedAdminCapability(ctx, 'employees.manage', 'division', div.id);

    const teamIds = Array.from(
      new Set(
        req.teamIds && req.teamIds.length > 0
          ? req.teamIds
          : req.teamId
            ? [req.teamId]
            : []
      )
    );
    let teamName: string | undefined;
    for (const tId of teamIds) {
      const tm = this.teams.find(
        (t) => t.id === tId && t.organisationId === orgId && divisionIds.includes(t.divisionId)
      );
      if (!tm) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Team '${tId}' not found in assigned divisions.`,
        });
      }
      if (!teamName) teamName = tm.name;
    }

    const projectIds = Array.from(new Set(req.projectIds ?? []));
    for (const projId of projectIds) {
      const proj = this.projects.find(
        (p) => p.id === projId && p.organisationId === orgId && divisionIds.includes(p.divisionId)
      );
      if (!proj) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Project '${projId}' not found in assigned divisions.`,
        });
      }
    }
    if (req.reportingManagerId) {
      const mgr = this.employees.find(
        (e) => e.id === req.reportingManagerId && e.organisationId === orgId
      );
      const mgrMeta = this.employeeAdminMeta.get(req.reportingManagerId);
      if (!mgr || (mgrMeta && !mgrMeta.isActive)) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Reporting manager '${req.reportingManagerId}' is invalid or inactive.`,
        });
      }
    }

    const employeeId = `emp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    // Prevalidate ALL requested roleAssignments atomically BEFORE mutating any state
    if (req.roleAssignments && req.roleAssignments.length > 0) {
      for (const ra of req.roleAssignments) {
        const role = this.customRoles.find((r) => r.id === ra.roleId && r.organisationId === orgId);
        if (!role || !role.isActive) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Role '${ra.roleId}' does not exist or is inactive.`,
          });
        }
        this.validateTargetScope(ra.scopeType, ra.scopeId, employeeId, orgId);
        this.requireScopedAdminCapability(ctx, 'roles.manage', ra.scopeType, ra.scopeId);
        const unauthorisedCaps = role.capabilities.filter(
          (c) => !this.canActorGrantCapabilityAtScope(ctx, c, ra.scopeType, ra.scopeId)
        );
        if (unauthorisedCaps.length > 0) {
          throw new AppError({
            title: 'Forbidden',
            status: 403,
            detail: `Cannot assign role '${role.code}' at scope '${ra.scopeType}:${ra.scopeId}': exceeds grant authority.`,
          });
        }
      }
    }

    const accountId = req.createAccount ? `acc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}` : undefined;
    const newEmp: EmployeeItem = {
      id: employeeId,
      organisationId: orgId,
      employeeCode: code,
      name,
      designation: req.designation?.trim() || 'Employee',
      divisionId: div.id,
      divisionName: div.name,
      divisionIds,
      teamId: teamIds[0],
      teamName,
      teamIds,
      projectIds,
      todayAttendance: 'Unknown',
      openTasksCount: 0,
      closedTasksCount: 0,
      phone,
      email: req.email?.trim(),
    };
    this.employees.push(newEmp);
    this.employeeAdminMeta.set(employeeId, {
      isActive: true,
      accountId,
      accountStatus: req.createAccount ? 'Active' : 'None',
      verificationStatus: req.createAccount ? 'Pending' : 'Verified',
      reportingManagerId: req.reportingManagerId,
      divisionIds,
      teamIds,
      projectIds,
    });
    this.liveAuthorityManagedEmployees.add(employeeId);

    if (req.roleAssignments && req.roleAssignments.length > 0) {
      for (const ra of req.roleAssignments) {
        this.assignScopedRole(
          { employeeId, roleId: ra.roleId, scopeType: ra.scopeType, scopeId: ra.scopeId },
          ctx
        );
      }
    }
    this.permissionGenerationCounter++;
    this.appendAuditLog(ctx, 'EMPLOYEE_ONBOARDED', `${name} (${code})`, 'Employee', employeeId);
    return this.listAdminEmployees(ctx).find((e) => e.id === employeeId)!;
  }

  public updateEmployeeMemberships(
    employeeId: string,
    payload: {
      divisionId: string;
      divisionIds?: string[];
      teamId?: string;
      teamIds?: string[];
      projectIds?: string[];
      reportingManagerId?: string;
    },
    authContext?: MockAuthContext | null
  ): AdminEmployeeRecord {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const emp = this.employees.find((e) => e.id === employeeId && e.organisationId === orgId);
    if (!emp) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Employee '${employeeId}' not found.` });
    }
    const div = this.divisions.find((d) => d.id === payload.divisionId && d.organisationId === orgId);
    if (!div) {
      throw new AppError({ title: 'Validation Error', status: 400, detail: `Unknown divisionId '${payload.divisionId}'.` });
    }
    const canManageMem =
      this.canActorGrantCapabilityAtScope(ctx, 'memberships.manage', 'division', div.id) ||
      this.canActorGrantCapabilityAtScope(ctx, 'employees.manage', 'division', div.id);
    if (!canManageMem) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Missing memberships.manage or employees.manage authority for division '${div.id}'.`,
      });
    }
    const divisionIds = Array.from(
      new Set(
        payload.divisionIds && payload.divisionIds.length > 0 ? payload.divisionIds : [div.id]
      )
    );
    for (const dId of divisionIds) {
      if (!this.divisions.some((d) => d.id === dId && d.organisationId === orgId)) {
        throw new AppError({ title: 'Validation Error', status: 400, detail: `Unknown divisionId '${dId}'.` });
      }
    }
    const teamIds = Array.from(
      new Set(
        payload.teamIds && payload.teamIds.length > 0
          ? payload.teamIds
          : payload.teamId
            ? [payload.teamId]
            : []
      )
    );
    let teamName: string | undefined;
    for (const tId of teamIds) {
      const tm = this.teams.find(
        (t) => t.id === tId && t.organisationId === orgId && divisionIds.includes(t.divisionId)
      );
      if (!tm) {
        throw new AppError({ title: 'Validation Error', status: 400, detail: `Team '${tId}' not in assigned divisions.` });
      }
      if (!teamName) teamName = tm.name;
    }
    const projectIds = Array.from(new Set(payload.projectIds ?? []));
    for (const pid of projectIds) {
      const proj = this.projects.find(
        (p) => p.id === pid && p.organisationId === orgId && divisionIds.includes(p.divisionId)
      );
      if (!proj) {
        throw new AppError({ title: 'Validation Error', status: 400, detail: `Project '${pid}' not in assigned divisions.` });
      }
    }
    emp.divisionId = div.id;
    emp.divisionName = div.name;
    emp.divisionIds = divisionIds;
    emp.teamId = teamIds[0];
    emp.teamName = teamName;
    emp.teamIds = teamIds;
    emp.projectIds = projectIds;
    const prev = this.employeeAdminMeta.get(employeeId) ?? {
      isActive: true,
      accountId: `acc_${employeeId}`,
      accountStatus: 'Active' as const,
      verificationStatus: 'Verified' as const,
      divisionIds,
      teamIds,
      projectIds,
    };
    this.employeeAdminMeta.set(employeeId, {
      ...prev,
      reportingManagerId: payload.reportingManagerId ?? prev.reportingManagerId,
      divisionIds,
      teamIds,
      projectIds,
    });
    this.liveAuthorityManagedEmployees.add(employeeId);
    this.permissionGenerationCounter++;
    this.appendAuditLog(ctx, 'EMPLOYEE_MEMBERSHIPS_UPDATED', `${emp.name} (${div.code})`, 'Employee', employeeId);
    return this.listAdminEmployees(ctx).find((e) => e.id === employeeId)!;
  }

  public setEmployeeActivation(
    employeeId: string,
    isActive: boolean,
    authContext?: MockAuthContext | null
  ): AdminEmployeeRecord {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'employees.manage', orgId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing employees.manage permission.',
      });
    }
    const emp = this.employees.find(
      (e) => e.id === employeeId && e.organisationId === orgId
    );
    if (!emp) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Employee '${employeeId}' not found.` });
    }
    this.requireScopedAdminCapability(ctx, 'employees.manage', 'division', emp.divisionId);
    if (!isActive && employeeId === (ctx.employeeId || ctx.userId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You cannot deactivate your own active account.',
      });
    }
    const prev = this.employeeAdminMeta.get(employeeId) ?? {
      isActive: true,
      accountId: `acc_${employeeId}`,
      accountStatus: 'Active' as const,
      verificationStatus: 'Verified' as const,
      divisionIds: emp.divisionIds ?? (emp.divisionId ? [emp.divisionId] : []),
      teamIds: emp.teamIds ?? (emp.teamId ? [emp.teamId] : []),
      projectIds: emp.projectIds ?? [],
    };
    this.employeeAdminMeta.set(employeeId, {
      ...prev,
      isActive,
      accountStatus: prev.accountStatus === 'None' ? 'None' : isActive ? 'Active' : 'Deactivated',
    });
    this.liveAuthorityManagedEmployees.add(employeeId);
    this.permissionGenerationCounter++;
    this.appendAuditLog(
      ctx,
      isActive ? 'EMPLOYEE_ACTIVATED' : 'EMPLOYEE_DEACTIVATED',
      `${emp.name} (${emp.employeeCode})`,
      'Employee',
      employeeId
    );
    return this.listAdminEmployees(ctx).find((e) => e.id === employeeId)!;
  }

  public listCustomRoles(authContext?: MockAuthContext | null): CustomRoleDefinition[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'roles.read', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing roles.read or roles.manage permission.',
      });
    }
    return this.customRoles.filter((r) => r.organisationId === orgId);
  }

  public createCustomRole(
    req: CreateCustomRoleRequest,
    authContext?: MockAuthContext | null
  ): CustomRoleDefinition {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing roles.manage permission to create custom roles.',
      });
    }
    const code = req.code?.trim().toUpperCase();
    const name = req.name?.trim();
    if (!code || !name || !req.capabilities || req.capabilities.length === 0) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Role code, name, and at least one capability are required.',
      });
    }
    if (this.customRoles.some((r) => r.organisationId === orgId && r.code === code)) {
      throw new AppError({
        title: 'Conflict',
        status: 409,
        detail: `Role code '${code}' already exists in this organisation.`,
      });
    }
    const unauthorisedCaps = req.capabilities.filter(
      (c) => !ctx.roleAssignments.some((r) => r.capabilities.includes(c))
    );
    if (unauthorisedCaps.length > 0) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Cannot create role with capabilities beyond your grant authority: ${unauthorisedCaps.join(', ')}`,
      });
    }
    const role: CustomRoleDefinition = {
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      organisationId: orgId,
      code,
      name,
      description: req.description?.trim(),
      capabilities: Array.from(new Set(req.capabilities)),
      isSystemRole: false,
      isActive: true,
    };
    this.customRoles.push(role);
    this.appendAuditLog(ctx, 'CUSTOM_ROLE_CREATED', `${role.name} (${role.code})`, 'Role', role.id);
    return role;
  }

  public toggleCustomRoleStatus(
    roleId: string,
    isActive: boolean,
    authContext?: MockAuthContext | null
  ): CustomRoleDefinition {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Missing roles.manage permission.' });
    }
    const role = this.customRoles.find((r) => r.id === roleId && r.organisationId === orgId);
    if (!role) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Role '${roleId}' not found.` });
    }
    if (!isActive && role.isSystemRole && role.code === 'MD') {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Essential system administrator role (MD) cannot be deactivated.',
      });
    }
    if (isActive) {
      const affectedAssignments: ScopedRoleAssignment[] = [];
      for (const [, list] of this.employeeRoleAssignments.entries()) {
        for (const a of list) {
          if (a.roleId === role.id || a.roleCode === role.code) {
            affectedAssignments.push(a);
          }
        }
      }
      if (affectedAssignments.length > 0) {
        for (const a of affectedAssignments) {
          this.requireScopedAdminCapability(ctx, 'roles.manage', a.scopeType, a.scopeId);
          const exceeds = role.capabilities.filter(
            (c) => !this.canActorGrantCapabilityAtScope(ctx, c, a.scopeType, a.scopeId)
          );
          if (exceeds.length > 0) {
            throw new AppError({
              title: 'Forbidden',
              status: 403,
              detail: `Cannot reactivate role '${role.code}': existing assignment at '${a.scopeType}:${a.scopeId}' exceeds your grant authority.`,
            });
          }
        }
      } else {
        this.requireScopedAdminCapability(ctx, 'roles.manage', 'organisation', orgId);
        const exceeds = role.capabilities.filter(
          (c) => !this.canActorGrantCapabilityAtScope(ctx, c, 'organisation', orgId)
        );
        if (exceeds.length > 0) {
          throw new AppError({
            title: 'Forbidden',
            status: 403,
            detail: `Cannot reactivate role '${role.code}': exceeds your organisation grant authority.`,
          });
        }
      }
    }
    role.isActive = isActive;
    this.permissionGenerationCounter++;
    this.appendAuditLog(
      ctx,
      isActive ? 'ROLE_ACTIVATED' : 'ROLE_DEACTIVATED',
      `${role.name} (${role.code})`,
      'Role',
      role.id
    );
    return role;
  }

  public assignScopedRole(
    req: AssignScopedRoleRequest,
    authContext?: MockAuthContext | null
  ): ScopedRoleAssignment[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing roles.manage permission to assign roles.',
      });
    }
    const actorEmpId = ctx.employeeId || ctx.userId;
    if (req.employeeId === actorEmpId) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Self-escalation is prohibited: you cannot assign roles to your own account.',
      });
    }
    const emp = this.employees.find(
      (e) => e.id === req.employeeId && e.organisationId === orgId
    );
    if (!emp) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Employee '${req.employeeId}' is not in your organisation.`,
      });
    }
    const role = this.customRoles.find((r) => r.id === req.roleId && r.organisationId === orgId);
    if (!role || !role.isActive) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Role '${req.roleId}' does not exist or is inactive.`,
      });
    }
    this.validateTargetScope(req.scopeType, req.scopeId, req.employeeId, orgId);
    this.requireScopedAdminCapability(ctx, 'roles.manage', req.scopeType, req.scopeId);
    const exceedsAuthority = role.capabilities.filter(
      (c) => !this.canActorGrantCapabilityAtScope(ctx, c, req.scopeType, req.scopeId)
    );
    if (exceedsAuthority.length > 0) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Cannot grant role '${role.code}' at scope '${req.scopeType}:${req.scopeId}' because it exceeds your scoped grant authority.`,
      });
    }

    const current = [...(this.employeeRoleAssignments.get(req.employeeId) ?? [])];
    const alreadyAssigned = current.some(
      (a) => a.roleId === role.id && a.scopeType === req.scopeType && a.scopeId === req.scopeId
    );
    if (!alreadyAssigned) {
      current.push({
        roleId: role.id,
        roleCode: role.code,
        roleName: role.name,
        scopeType: req.scopeType,
        scopeId: req.scopeId,
        capabilities: role.capabilities,
      });
      this.employeeRoleAssignments.set(req.employeeId, current);
      this.liveAuthorityManagedEmployees.add(req.employeeId);
      this.permissionGenerationCounter++;
      this.appendAuditLog(
        ctx,
        'SCOPED_ROLE_ASSIGNED',
        `${role.code} -> ${emp.name} (${req.scopeType}:${req.scopeId})`,
        'Role',
        role.id
      );
    }
    return this.getEffectiveRoleAssignmentsForEmployee(req.employeeId, orgId);
  }

  public revokeScopedRole(
    employeeId: string,
    roleId: string,
    scopeType: string,
    scopeId: string,
    authContext?: MockAuthContext | null
  ): ScopedRoleAssignment[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Missing roles.manage permission.' });
    }
    if (employeeId === (ctx.employeeId || ctx.userId)) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Self-modification of roles is prohibited.' });
    }
    const emp = this.employees.find(
      (e) => e.id === employeeId && e.organisationId === orgId
    );
    if (!emp) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Employee '${employeeId}' is not in your organisation.`,
      });
    }
    this.validateTargetScope(scopeType, scopeId, employeeId, orgId);
    this.requireScopedAdminCapability(
      ctx,
      'roles.manage',
      scopeType as 'organisation' | 'division' | 'team' | 'project' | 'self',
      scopeId
    );
    const current = this.employeeRoleAssignments.get(employeeId) ?? [];
    const next = current.filter(
      (a) => !(a.roleId === roleId && a.scopeType === scopeType && a.scopeId === scopeId)
    );
    this.employeeRoleAssignments.set(employeeId, next);
    this.liveAuthorityManagedEmployees.add(employeeId);
    this.permissionGenerationCounter++;
    this.appendAuditLog(ctx, 'SCOPED_ROLE_REVOKED', `${roleId} from ${emp.name} (${employeeId})`, 'Role', roleId);
    return this.getEffectiveRoleAssignmentsForEmployee(employeeId, orgId);
  }

  public getEmployeeRoleAssignmentsSummary(
    employeeId: string,
    authContext?: MockAuthContext | null
  ): ScopedRoleAssignment[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'roles.read', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'roles.manage', orgId)
    ) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Missing roles.read permission.' });
    }
    const emp = this.employees.find(
      (e) => e.id === employeeId && e.organisationId === orgId
    );
    if (!emp) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Employee '${employeeId}' is not in your organisation.`,
      });
    }
    const hasOrgRolesRead =
      this.canActorGrantCapabilityAtScope(ctx, 'roles.read', 'organisation', orgId) ||
      this.canActorGrantCapabilityAtScope(ctx, 'roles.manage', 'organisation', orgId);
    if (!hasOrgRolesRead) {
      const canInspectEmpDiv =
        this.canActorGrantCapabilityAtScope(ctx, 'roles.read', 'division', emp.divisionId) ||
        this.canActorGrantCapabilityAtScope(ctx, 'roles.manage', 'division', emp.divisionId);
      if (!canInspectEmpDiv) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Employee '${employeeId}' belongs to division '${emp.divisionId}' outside your roles scope.`,
        });
      }
      return this.getEffectiveRoleAssignmentsForEmployee(employeeId, orgId).filter(
        (a) =>
          this.canActorGrantCapabilityAtScope(ctx, 'roles.read', a.scopeType, a.scopeId) ||
          this.canActorGrantCapabilityAtScope(ctx, 'roles.manage', a.scopeType, a.scopeId)
      );
    }
    return this.getEffectiveRoleAssignmentsForEmployee(employeeId, orgId);
  }

  public createDelegation(
    req: CreateDelegationRequest,
    authContext?: MockAuthContext | null
  ): RoleDelegationItem {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'delegations.manage', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'admins.manage_delegations', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing delegations.manage permission.',
      });
    }
    const actorEmpId = ctx.employeeId || ctx.userId || '';
    if (req.delegateeId === actorEmpId) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Cannot delegate authority to yourself.',
      });
    }
    const delegatee = this.employees.find(
      (e) => e.id === req.delegateeId && (e.organisationId ?? 'org-scipl') === orgId
    );
    if (!delegatee) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Delegatee '${req.delegateeId}' not found in organisation.`,
      });
    }
    const startMs = Date.parse(req.startsAtUtc);
    const endMs = Date.parse(req.validUntilUtc);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs >= endMs) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Delegation requires valid startsAtUtc earlier than validUntilUtc.',
      });
    }
    this.validateTargetScope(req.scopeType, req.scopeId, delegatee.id, orgId);
    const canManageDelegationAtScope =
      this.canActorGrantCapabilityAtScope(ctx, 'delegations.manage', req.scopeType, req.scopeId) ||
      this.canActorGrantCapabilityAtScope(ctx, 'admins.manage_delegations', req.scopeType, req.scopeId);
    if (!canManageDelegationAtScope) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Missing delegations.manage authority for scope '${req.scopeType}:${req.scopeId}'.`,
      });
    }
    const exceeds = req.delegatedCapabilities.filter(
      (c) => !this.canActorGrantCapabilityAtScope(ctx, c, req.scopeType, req.scopeId)
    );
    if (exceeds.length > 0) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Delegation cannot exceed delegator's scoped grant authority: ${exceeds.join(', ')}`,
      });
    }
    const actor = this.getActorIdentity(ctx);
    const nowMs = this.nowMsProvider();
    const storedItem: RoleDelegationItem = {
      id: `del_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      organisationId: orgId,
      delegatorId: actor.id,
      delegatorName: actor.name,
      delegateeId: delegatee.id,
      delegateeName: delegatee.name,
      scope: `${req.scopeType}:${req.scopeId}`,
      scopeType: req.scopeType,
      scopeId: req.scopeId,
      role: req.role,
      delegatedCapabilities: req.delegatedCapabilities,
      startsAtUtc: req.startsAtUtc,
      validUntilUtc: req.validUntilUtc,
      active: true,
    };
    this.delegations.unshift(storedItem);
    this.permissionGenerationCounter++;
    this.appendAuditLog(
      ctx,
      'DELEGATION_CREATED',
      `${req.role} -> ${delegatee.name} (${storedItem.scope})`,
      'Delegation',
      storedItem.id
    );
    return {
      ...storedItem,
      active: startMs <= nowMs && endMs > nowMs,
    };
  }

  public revokeDelegation(
    delegationId: string,
    authContext?: MockAuthContext | null
  ): RoleDelegationItem {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const del = this.delegations.find((d) => d.id === delegationId && d.organisationId === orgId);
    if (!del) {
      throw new AppError({ title: 'Not Found', status: 404, detail: `Delegation '${delegationId}' not found.` });
    }
    const scopeType = del.scopeType ?? 'division';
    const scopeId = del.scopeId ?? '1';
    const canRevoke =
      this.canActorGrantCapabilityAtScope(ctx, 'delegations.manage', scopeType, scopeId) ||
      this.canActorGrantCapabilityAtScope(ctx, 'admins.manage_delegations', scopeType, scopeId);
    if (!canRevoke) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Missing delegations.manage authority for scope '${scopeType}:${scopeId}'.`,
      });
    }
    del.active = false;
    del.revokedAtUtc = new Date().toISOString();
    this.permissionGenerationCounter++;
    this.appendAuditLog(ctx, 'DELEGATION_REVOKED', `${del.role} (${del.delegateeName})`, 'Delegation', del.id);
    return del;
  }

  public getAppConfig(authContext?: MockAuthContext | null): AppConfigSettings {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'config.manage', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'config.read', orgId)
    ) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Missing config.manage permission.' });
    }
    return (
      this.appConfigs.get(orgId) ?? {
        organisationId: orgId,
        organisationName: 'SCIPL Office',
        timeZone: 'Asia/Kolkata',
        defaultLanguage: 'en',
        requireBiometricForApprovals: false,
        allowOfflineTaskDrafts: true,
        updatedAtUtc: new Date().toISOString(),
        updatedBy: 'System',
      }
    );
  }

  public updateAppConfig(
    patch: Partial<Omit<AppConfigSettings, 'organisationId' | 'updatedAtUtc' | 'updatedBy'>>,
    authContext?: MockAuthContext | null
  ): AppConfigSettings {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (!hasAnyCapability(ctx.roleAssignments, 'config.manage', orgId)) {
      throw new AppError({ title: 'Forbidden', status: 403, detail: 'Missing config.manage permission.' });
    }
    const current = this.getAppConfig(ctx);
    const actor = this.getActorIdentity(ctx);
    const updated: AppConfigSettings = {
      ...current,
      ...patch,
      organisationId: orgId,
      updatedAtUtc: new Date().toISOString(),
      updatedBy: actor.name,
    };
    this.appConfigs.set(orgId, updated);
    this.appendAuditLog(ctx, 'APP_CONFIG_UPDATED', `Organisation settings (${orgId})`, 'Config', orgId);
    return updated;
  }

  private attendanceRecords: AttendanceRecord[] = mockAttendanceRecords.map((r) => ({ ...r }));

  private filterAuthorizedAttendanceRecords(
    params?: {
      period?: string;
      from?: string;
      to?: string;
      timeZone?: string;
      divisionId?: string;
      teamId?: string;
      projectId?: string;
      employeeId?: string;
      status?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): AttendanceRecord[] {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const attCaps = ['attendance.view', 'attendance.read_scope'];
    const empId = ctx.employeeId || ctx.userId;

    const hasOrgAtt = this.canAccessAny(ctx.roleAssignments, attCaps, {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });
    const hasAnyDivisionOrTeamOrSelfAtt =
      hasOrgAtt ||
      this.divisions.some(
        (d) =>
          (d.organisationId ?? 'org-scipl') === orgId &&
          this.canAccessAny(ctx.roleAssignments, attCaps, {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: d.id,
          })
      ) ||
      this.teams.some(
        (t) =>
          (t.organisationId ?? 'org-scipl') === orgId &&
          this.canAccessAny(ctx.roleAssignments, attCaps, {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'team',
            scopeId: t.id,
          })
      ) ||
      this.projects.some(
        (p) =>
          (p.organisationId ?? 'org-scipl') === orgId &&
          this.canAccessAny(ctx.roleAssignments, attCaps, {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'project',
            scopeId: p.id,
          })
      ) ||
      (Boolean(empId) &&
        this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'self',
          scopeId: empId,
        }));

    if (!hasAnyDivisionOrTeamOrSelfAtt) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to view attendance records.',
      });
    }

    // Validate filters — never silently ignore invalid filters
    const validStatuses = new Set(['Present', 'Late', 'Absent', 'Leave', 'Off']);
    if (params?.status && !validStatuses.has(params.status)) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: `Invalid attendance status filter '${params.status}'.`,
      });
    }
    if (params?.divisionId) {
      const div = this.divisions.find(
        (d) => d.id === params.divisionId && (d.organisationId ?? 'org-scipl') === orgId
      );
      if (!div) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown divisionId filter '${params.divisionId}'.`,
        });
      }
      if (
        !hasOrgAtt &&
        !this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: params.divisionId,
        })
      ) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Division '${params.divisionId}' attendance is outside your authorised scope.`,
        });
      }
    }
    if (params?.teamId) {
      const tm = this.teams.find(
        (t) => t.id === params.teamId && (t.organisationId ?? 'org-scipl') === orgId
      );
      if (!tm) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown teamId filter '${params.teamId}'.`,
        });
      }
    }
    if (params?.projectId) {
      const proj = this.projects.find(
        (p) => p.id === params.projectId && (p.organisationId ?? 'org-scipl') === orgId
      );
      if (!proj) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown projectId filter '${params.projectId}'.`,
        });
      }
    }
    if (params?.employeeId) {
      const emp = this.employees.find(
        (e) => e.id === params.employeeId && (e.organisationId ?? 'org-scipl') === orgId
      );
      if (!emp && params.employeeId !== empId) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown employeeId filter '${params.employeeId}'.`,
        });
      }
    }

    const tz = params?.timeZone || 'Asia/Kolkata';
    let fromDateKey: string | null = null;
    let toDateKey: string | null = null;
    if (params?.from || params?.to || params?.period) {
      const preset: PeriodPreset =
        params?.period === 'week' || params?.period === 'month' || params?.period === 'custom'
          ? params.period
          : 'today';
      const resolvedRange =
        params?.from || params?.to
          ? { from: params.from, to: params.to, timeZone: tz }
          : resolvePeriodQueryParams(preset, { timeZone: tz });
      if (resolvedRange.from) {
        const ms = Date.parse(resolvedRange.from);
        if (Number.isNaN(ms)) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Invalid 'from' date: '${resolvedRange.from}'.`,
          });
        }
        fromDateKey = this.getLocalDateKey(resolvedRange.from, tz);
      }
      if (resolvedRange.to) {
        const ms = Date.parse(resolvedRange.to);
        if (Number.isNaN(ms)) {
          throw new AppError({
            title: 'Validation Error',
            status: 400,
            detail: `Invalid 'to' date: '${resolvedRange.to}'.`,
          });
        }
        toDateKey = this.getLocalDateKey(resolvedRange.to, tz);
      }
      if (fromDateKey && toDateKey && fromDateKey > toDateKey) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `'from' date cannot be later than 'to' date.`,
        });
      }
    }

    let list = this.attendanceRecords.filter((r) => {
      if ((r.organisationId ?? 'org-scipl') !== orgId) return false;
      if (hasOrgAtt) return true;
      if (
        r.divisionId &&
        this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: r.divisionId,
        })
      ) {
        return true;
      }
      if (
        r.teamId &&
        this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'team',
          scopeId: r.teamId,
        })
      ) {
        return true;
      }
      if (
        r.projectId &&
        this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'project',
          scopeId: r.projectId,
        })
      ) {
        return true;
      }
      return (
        Boolean(empId) &&
        r.employeeId === empId &&
        this.canAccessAny(ctx.roleAssignments, attCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'self',
          scopeId: empId,
        })
      );
    });

    if (fromDateKey) {
      list = list.filter((r) => r.businessDate >= fromDateKey!);
    }
    if (toDateKey) {
      list = list.filter((r) => r.businessDate <= toDateKey!);
    }
    if (params?.divisionId) {
      list = list.filter((r) => r.divisionId === params.divisionId);
    }
    if (params?.teamId) {
      list = list.filter((r) => r.teamId === params.teamId);
    }
    if (params?.projectId) {
      list = list.filter((r) => r.projectId === params.projectId);
    }
    if (params?.employeeId) {
      list = list.filter((r) => r.employeeId === params.employeeId);
    }
    if (params?.query) {
      const q = params.query.toLowerCase();
      list = list.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeCode.toLowerCase().includes(q) ||
          r.teamName.toLowerCase().includes(q)
      );
    }
    if (params?.status) {
      list = list.filter((r) => r.status === params.status);
    }
    return list;
  }

  public getAttendanceRecords(
    statusOrParams?:
      | string
      | {
          period?: string;
          from?: string;
          to?: string;
          timeZone?: string;
          status?: string;
          divisionId?: string;
          teamId?: string;
          projectId?: string;
          employeeId?: string;
          query?: string;
        },
    authContext?: MockAuthContext | null
  ): AttendanceRecord[] {
    const params =
      typeof statusOrParams === 'string' ? { status: statusOrParams } : (statusOrParams ?? {});
    return this.filterAuthorizedAttendanceRecords(params, authContext);
  }

  public getCompareAnalytics(
    params?: { dimension?: CompareDimension; period?: string },
    authContext?: MockAuthContext | null
  ): CompareAnalyticsResponse {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    if (
      !hasAnyCapability(ctx.roleAssignments, 'analytics.compare', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'analytics.view', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing analytics.compare or analytics.view capability.',
      });
    }
    const dimension: CompareDimension = params?.dimension ?? 'division';
    const period: PeriodPreset =
      params?.period === 'today' ||
      params?.period === 'week' ||
      params?.period === 'month' ||
      params?.period === 'custom'
        ? params.period
        : 'month';
    const periodRange = resolvePeriodQueryParams(period);

    const metricsCatalog: CompareAnalyticsResponse['metricsCatalog'] = [
      { key: 'completionPct', label: 'Completion Rate', unit: '%', targetValue: 85 },
      { key: 'openCount', label: 'Open Tasks', unit: 'count', targetValue: null },
      { key: 'attendancePct', label: 'Attendance Rate', unit: '%', targetValue: 90 },
    ];

    const hasTaskScope = (scopeType: 'division' | 'team' | 'project', scopeId: string) =>
      this.canAccessAny(ctx.roleAssignments, ['tasks.view', 'tasks.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['tasks.view', 'tasks.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType,
        scopeId,
      });

    const hasAttScope = (scopeType: 'division' | 'team' | 'project', scopeId: string) =>
      this.canAccessAny(ctx.roleAssignments, ['attendance.view', 'attendance.read_scope'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      }) ||
      this.canAccessAny(ctx.roleAssignments, ['attendance.view', 'attendance.read_scope'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType,
        scopeId,
      });

    let rows: CompareAnalyticsResponse['rows'] = [];
    if (dimension === 'division') {
      rows = this.listDivisions(ctx).map((d) => {
        const canTasks = hasTaskScope('division', d.id);
        const canAtt = hasAttScope('division', d.id);
        const taskSummary = canTasks
          ? this.getTaskSummary(
              { divisionId: d.id, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attKpis = canAtt
          ? this.getAttendanceKpis(
              { divisionId: d.id, period, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attPct =
          attKpis && attKpis.totalRecords > 0
            ? Math.round(((attKpis.present + attKpis.late) / attKpis.totalRecords) * 100)
            : null;
        return {
          entityId: d.id,
          entityName: d.name,
          subtitle: `${d.peopleCount} staff`,
          metrics: {
            completionPct: taskSummary && taskSummary.total > 0 ? taskSummary.completionPercentage : null,
            openCount: taskSummary ? taskSummary.open : null,
            attendancePct: attPct,
          },
        };
      });
    } else if (dimension === 'team') {
      rows = this.listTeams(undefined, ctx).map((t) => {
        const canTasks = hasTaskScope('team', t.id);
        const canAtt = hasAttScope('team', t.id);
        const summary = canTasks
          ? this.getTaskSummary(
              { teamId: t.id, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attKpis = canAtt
          ? this.getAttendanceKpis(
              { teamId: t.id, period, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attPct =
          attKpis && attKpis.totalRecords > 0
            ? Math.round(((attKpis.present + attKpis.late) / attKpis.totalRecords) * 100)
            : null;
        return {
          entityId: t.id,
          entityName: t.name,
          subtitle: t.divisionName,
          metrics: {
            completionPct: summary && summary.total > 0 ? summary.completionPercentage : null,
            openCount: summary ? summary.open : null,
            attendancePct: attPct,
          },
        };
      });
    } else {
      rows = this.listProjects(undefined, ctx).map((p) => {
        const canTasks = hasTaskScope('project', p.id);
        const canAtt = hasAttScope('project', p.id);
        const summary = canTasks
          ? this.getTaskSummary(
              { projectId: p.id, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attKpis = canAtt
          ? this.getAttendanceKpis(
              { projectId: p.id, period, from: periodRange.from, to: periodRange.to, timeZone: periodRange.timeZone },
              ctx
            )
          : null;
        const attPct =
          attKpis && attKpis.totalRecords > 0
            ? Math.round(((attKpis.present + attKpis.late) / attKpis.totalRecords) * 100)
            : null;
        return {
          entityId: p.id,
          entityName: p.name,
          subtitle: p.divisionName,
          metrics: {
            completionPct: summary && summary.total > 0 ? summary.completionPercentage : null,
            openCount: summary ? summary.open : null,
            attendancePct: attPct,
          },
        };
      });
    }

    return {
      dimension,
      period,
      isProvisionalDevFixture: true,
      sourceLabel: 'Development Mock Dataset · Official Targets Pending PO Approval',
      metricsCatalog,
      rows,
    };
  }

  public getTrendAnalytics(
    params?: { period?: string; divisionId?: string },
    authContext?: MockAuthContext | null
  ): TrendSeriesResponse {
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const trendCaps = ['analytics.trends', 'analytics.view'];
    if (
      !hasAnyCapability(ctx.roleAssignments, 'analytics.trends', orgId) &&
      !hasAnyCapability(ctx.roleAssignments, 'analytics.view', orgId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing analytics.trends or analytics.view capability.',
      });
    }
    const hasOrgTrends = this.canAccessAny(ctx.roleAssignments, trendCaps, {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });

    let divisionOffset = 0;
    let scopeLabel = 'Organisation';
    if (params?.divisionId) {
      const div = this.divisions.find(
        (d) => d.id === params.divisionId && (d.organisationId ?? 'org-scipl') === orgId
      );
      if (!div) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown divisionId '${params.divisionId}' for trends.`,
        });
      }
      const canScopeDiv =
        hasOrgTrends ||
        this.canAccessAny(ctx.roleAssignments, trendCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: div.id,
        });
      if (!canScopeDiv) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Division '${params.divisionId}' trends are outside your authorised scope.`,
        });
      }
      scopeLabel = div.name;
      divisionOffset = (div.id.charCodeAt(0) % 7) - 3;
    } else if (!hasOrgTrends) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Organisation-wide historical trend series requires organisation-scoped analytics permission.',
      });
    }

    const period = params?.period || 'week';
    const basePoints =
      period === 'month'
        ? [
            { label: 'Wk 1', value: 74, target: 85 },
            { label: 'Wk 2', value: 79, target: 85 },
            { label: 'Wk 3', value: 83, target: 85 },
            { label: 'Wk 4', value: 86, target: 85 },
          ]
        : period === 'today'
          ? [
              { label: '09:00', value: 68, target: 85 },
              { label: '12:00', value: 75, target: 85 },
              { label: '15:00', value: 80, target: 85 },
              { label: '18:00', value: 84, target: 85 },
            ]
          : [
              { label: 'Mon', value: 72, target: 85 },
              { label: 'Tue', value: 76, target: 85 },
              { label: 'Wed', value: 81, target: 85 },
              { label: 'Thu', value: 79, target: 85 },
              { label: 'Fri', value: 84, target: 85 },
            ];
    const points = basePoints.map((pt) => ({
      ...pt,
      value: Math.max(0, Math.min(100, pt.value + divisionOffset)),
    }));

    return {
      period,
      unit: '%',
      metricLabel: `Task Completion Rate (${scopeLabel})`,
      targetLabel: 'Provisional Target: 85%',
      isProvisionalDevFixture: true,
      sourceLabel: `Development Mock Dataset · ${scopeLabel} Historical Series`,
      points,
    };
  }

  // Notifications
  private requireNotificationPermission(ctx: MockAuthContext): void {
    const notifCaps = [
      'notifications.view',
      'notifications.read',
      'alerts.view',
      'notifications.manage',
    ];
    const permitted = notifCaps.some((cap) =>
      hasAnyCapability(ctx.roleAssignments, cap, ctx.organisationId ?? undefined)
    );
    if (!permitted) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Missing required notification permission.',
      });
    }
  }

  private isNotificationOwnedByActor(n: NotificationItem, ctx: MockAuthContext): boolean {
    const actorRecipientId = ctx.employeeId || ctx.userId;
    if (!actorRecipientId || !n.organisationId || !n.recipientEmployeeId) return false;
    return (
      n.organisationId === ctx.organisationId &&
      n.recipientEmployeeId === actorRecipientId
    );
  }

  public listNotifications(
    filters?: { unreadOnly?: boolean; actionableOnly?: boolean },
    authContext?: MockAuthContext | null
  ): NotificationItem[] {
    const ctx = this.requireAuthContext(authContext);
    this.requireNotificationPermission(ctx);
    let result = this.notifications.filter((n) => this.isNotificationOwnedByActor(n, ctx));
    if (filters?.unreadOnly) {
      result = result.filter((n) => !n.isRead);
    }
    if (filters?.actionableOnly) {
      result = result.filter((n) => n.actionable);
    }
    return result;
  }

  public getUnreadNotificationCount(authContext?: MockAuthContext | null): number {
    return this.listNotifications({ unreadOnly: true }, authContext).length;
  }

  public markNotificationAsRead(id: string, authContext?: MockAuthContext | null): NotificationItem {
    const ctx = this.requireAuthContext(authContext);
    this.requireNotificationPermission(ctx);
    const notif = this.notifications.find((n) => n.id === id && this.isNotificationOwnedByActor(n, ctx));
    if (!notif) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Notification ${id} not found for your account.`,
      });
    }
    notif.isRead = true;
    return notif;
  }

  public markAllNotificationsAsRead(authContext?: MockAuthContext | null): { count: number } {
    const ctx = this.requireAuthContext(authContext);
    this.requireNotificationPermission(ctx);
    let count = 0;
    this.notifications.forEach((n) => {
      if (this.isNotificationOwnedByActor(n, ctx) && !n.isRead) {
        n.isRead = true;
        count++;
      }
    });
    return { count };
  }

  public executeNotificationAction(
    id: string,
    actionCode: TaskActionCode,
    authContext?: MockAuthContext | null
  ): { notification: NotificationItem; task: TaskItem } {
    const ctx = this.requireAuthContext(authContext);
    this.requireNotificationPermission(ctx);
    const notif = this.notifications.find((n) => n.id === id && this.isNotificationOwnedByActor(n, ctx));
    if (!notif) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Notification ${id} not found for your account.`,
      });
    }
    // Execute authorised task action BEFORE mutating notification state
    const task = this.executeTaskAction(notif.entityId, { code: actionCode }, undefined, ctx);
    notif.isRead = true;
    notif.actionable = false;
    notif.allowedActions = [];
    return { notification: notif, task };
  }

  // --- PDR-02: Task-type workflow mapping & override ---
  public getDefaultWorkflowForTaskType(taskType: TaskType): WorkflowTemplateCode {
    return this.taskTypeWorkflowMap[taskType] ?? 'general';
  }

  public setTaskTypeWorkflowMapping(
    taskType: TaskType,
    templateCode: WorkflowTemplateCode,
    authContext?: MockAuthContext | null
  ): void {
    const ctx = this.requireAuthContext(authContext);
    this.requireScopedAdminCapability(ctx, 'config.manage', 'organisation', ctx.organisationId!);
    this.taskTypeWorkflowMap[taskType] = templateCode;
  }

  // --- PDR-03: Configurable deadline priority suggestion ---
  public setPrioritySuggestionRule(rule: PrioritySuggestionRuleConfig): void {
    this.prioritySuggestionRule = { ...rule };
  }

  public suggestPriorityForDeadline(
    dueAtUtc: string,
    rule: PrioritySuggestionRuleConfig = this.prioritySuggestionRule
  ): TaskPriority {
    const dueMs = Date.parse(dueAtUtc);
    if (Number.isNaN(dueMs)) return 'Normal';
    const diffDays = (dueMs - this.nowMsProvider()) / (24 * 60 * 60 * 1000);
    if (diffDays <= rule.urgentMaxDays) return 'Urgent';
    if (diffDays <= rule.highMaxDays) return 'High';
    if (diffDays <= rule.normalMaxDays) return 'Normal';
    return 'Low';
  }

  // --- PDR-04: Explicit SoD exception configuration ---
  public setSodSelfApprovalExceptionEnabled(enabled: boolean): void {
    this.sodSelfApprovalExceptionEnabled = enabled;
  }

  // --- PDR-05: Configurable working-day & holiday calendars ---
  public setWorkingCalendarConfig(config: WorkingCalendarConfig): void {
    const key = config.divisionId
      ? `${config.organisationId}:div:${config.divisionId}`
      : `${config.organisationId}:org`;
    this.workingCalendars.set(key, {
      ...config,
      workingDays: [...config.workingDays],
      holidays: [...config.holidays],
    });
  }

  public getWorkingCalendarConfig(
    organisationId: string,
    divisionId?: string
  ): WorkingCalendarConfig {
    if (divisionId) {
      const divCal = this.workingCalendars.get(`${organisationId}:div:${divisionId}`);
      if (divCal) return divCal;
    }
    const orgCal = this.workingCalendars.get(`${organisationId}:org`);
    if (orgCal) return orgCal;
    return {
      organisationId,
      divisionId,
      workingDays: [1, 2, 3, 4, 5, 6],
      holidays: [],
      holidayConflictPolicy: 'shift_forward',
      isProvisionalPolicy: true,
    };
  }

  public advanceToNextWorkingDate(dateIso: string, calendar: WorkingCalendarConfig): string {
    const holidaySet = new Set(calendar.holidays);
    const workingSet = new Set(calendar.workingDays);
    if (workingSet.size === 0) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Working calendar must specify at least one working day.',
      });
    }
    const cursor = new Date(`${dateIso.slice(0, 10)}T00:00:00.000Z`);
    const step = calendar.holidayConflictPolicy === 'shift_backward' ? -1 : 1;
    for (let i = 0; i < 60; i++) {
      const iso = cursor.toISOString().slice(0, 10);
      const day = cursor.getUTCDay();
      if (workingSet.has(day) && !holidaySet.has(iso)) {
        return iso;
      }
      cursor.setUTCDate(cursor.getUTCDate() + step);
    }
    return dateIso.slice(0, 10);
  }

  // --- PDR-07: Hold and deadline extension request lifecycle ---
  public submitTaskChangeRequest(
    taskId: string,
    req: {
      requestType: 'hold' | 'extension';
      reason: string;
      requestedDueAtUtc?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskChangeRequest {
    const ctx = this.requireAuthContext(authContext);
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task || !this.canViewTask(task, ctx)) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Task ${taskId} not found in your authorised scope.`,
      });
    }
    if (req.requestType === 'extension' && !req.requestedDueAtUtc) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Extension request requires requestedDueAtUtc.',
      });
    }
    const actor = this.getActorIdentity(ctx);
    const requestId = `tcr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: TaskChangeRequest = {
      id: requestId,
      taskId: task.id,
      organisationId: task.organisationId ?? ctx.organisationId!,
      requestType: req.requestType,
      status: 'Pending',
      requestedByEmployeeId: actor.id,
      requestedAtUtc: new Date(this.nowMsProvider()).toISOString(),
      requestedDueAtUtc: req.requestedDueAtUtc,
      reason: req.reason,
      rowVersion: `TCR_${Date.now()}`,
    };
    this.taskChangeRequests.set(requestId, record);
    if (task.workflowSnapshot) {
      task.workflowSnapshot.pendingRequests = {
        ...task.workflowSnapshot.pendingRequests,
        ...(req.requestType === 'hold'
          ? {
              holdRequest: {
                requestId,
                requestedBy: actor.id,
                requestedAtUtc: record.requestedAtUtc,
                reason: req.reason,
                status: 'Pending' as const,
              },
            }
          : {
              extensionRequest: {
                requestId,
                requestedBy: actor.id,
                requestedAtUtc: record.requestedAtUtc,
                requestedDueAtUtc: req.requestedDueAtUtc || task.dueAtUtc,
                reason: req.reason,
                status: 'Pending' as const,
              },
            }),
      };
    }
    return { ...record };
  }

  public decideTaskChangeRequest(
    requestId: string,
    payload: {
      decision: 'approve' | 'reject';
      decisionNote?: string;
      ifMatch?: string;
    },
    authContext?: MockAuthContext | null
  ): { request: TaskChangeRequest; task: TaskItem } {
    const ctx = this.requireAuthContext(authContext);
    const record = this.taskChangeRequests.get(requestId);
    if (!record) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Task change request ${requestId} not found.`,
      });
    }
    if (record.status !== 'Pending') {
      throw new AppError({
        title: 'Conflict',
        status: 409,
        detail: `Task change request ${requestId} has already been ${record.status.toLowerCase()}.`,
      });
    }
    if (payload.ifMatch && payload.ifMatch !== record.rowVersion) {
      throw new AppError({
        title: 'Precondition Failed',
        status: 409,
        detail: 'Stale request rowVersion.',
      });
    }
    const task = this.tasks.find((t) => t.id === record.taskId);
    if (!task) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Target task ${record.taskId} not found.`,
      });
    }
    const actor = this.getActorIdentity(ctx);
    if (actor.id === record.requestedByEmployeeId) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Self-approval of hold or extension requests is prohibited (PDR-07).',
      });
    }
    const actionCode: TaskActionCode =
      record.requestType === 'hold' ? 'approveHold' : 'approveExtension';
    const auth = this.authorizeTaskActionActor(task, actionCode, ctx);
    if (!auth.allowed) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: auth.reason || 'Insufficient authority to decide this request.',
      });
    }

    const nowIso = new Date(this.nowMsProvider()).toISOString();
    record.status = payload.decision === 'approve' ? 'Approved' : 'Rejected';
    record.decidedByEmployeeId = actor.id;
    record.decidedAtUtc = nowIso;
    record.decisionNote = payload.decisionNote;
    record.rowVersion = `TCR_${Date.now()}_decided`;

    if (payload.decision === 'approve') {
      if (record.requestType === 'hold') {
        const preservedStage = task.workflowSnapshot?.currentStageCode;
        task.status = 'Hold';
        if (task.workflowSnapshot) {
          task.workflowSnapshot.lifecycleStatus = 'OnHold';
          if (preservedStage) {
            task.workflowSnapshot.currentStageCode = preservedStage;
          }
          task.workflowSnapshot.pendingRequests = {
            ...task.workflowSnapshot.pendingRequests,
            holdRequest: null,
          };
        }
      } else if (record.requestType === 'extension' && record.requestedDueAtUtc) {
        task.dueAtUtc = record.requestedDueAtUtc;
        if (task.workflowSnapshot) {
          task.workflowSnapshot.pendingRequests = {
            ...task.workflowSnapshot.pendingRequests,
            extensionRequest: null,
          };
        }
      }
    }

    this.auditLogs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      organisationId: record.organisationId,
      action: `TASK_${record.requestType.toUpperCase()}_${record.status.toUpperCase()}`,
      actor: ctx.displayName || actor.name,
      actorAccountId: ctx.accountId || ctx.userId,
      actorEmployeeId: actor.id,
      target: `${task.id} (request ${record.id})`,
      targetType: 'Config',
      timestampUtc: nowIso,
      ipAddress: '127.0.0.1',
      status: 'Success',
    });

    return {
      request: { ...record },
      task: {
        ...task,
        allowedActions: this.deriveAllowedActions(task, ctx),
      },
    };
  }

  // --- PDR-09: Assignment batch consolidated monitoring ---
  public getAssignmentBatchSummary(
    assignmentBatchId: string,
    authContext?: MockAuthContext | null
  ): AssignmentBatchSummary {
    const ctx = this.requireAuthContext(authContext);
    const matching = this.tasks.filter(
      (t) =>
        t.assignmentBatchId === assignmentBatchId &&
        (t.organisationId ?? 'org-scipl') === ctx.organisationId &&
        this.canViewTask(t, ctx)
    );
    if (matching.length === 0) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Assignment batch '${assignmentBatchId}' not found in your authorised scope.`,
      });
    }
    const nowMs = this.nowMsProvider();
    const totalTasks = matching.length;
    const completedCount = matching.filter((t) => t.status === 'Closed').length;
    const holdCount = matching.filter((t) => t.status === 'Hold').length;
    const inProgressCount = matching.filter(
      (t) => t.status === 'InProgress' || t.status === 'InReview' || t.status === 'QA'
    ).length;
    const openCount = matching.filter((t) => t.status !== 'Closed').length;
    const overdueCount = matching.filter(
      (t) => t.status !== 'Closed' && Date.parse(t.dueAtUtc) < nowMs
    ).length;
    const averageProgressPercent = Math.round(
      matching.reduce((acc, t) => acc + (t.progressPercentage ?? 0), 0) / totalTasks
    );
    return {
      assignmentBatchId,
      totalTasks,
      openCount,
      inProgressCount,
      holdCount,
      completedCount,
      overdueCount,
      averageProgressPercent,
      tasks: matching.map((t) => ({
        ...t,
        allowedActions: this.deriveAllowedActions(t, ctx),
      })),
    };
  }

  // --- PDR-10: Permission-restricted executive financial insights ---
  private getAuthorisedFinanceScopes(
    ctx: MockAuthContext,
    capability: 'finance.view' | 'finance.compare' | 'finance.trends'
  ): { hasOrg: boolean; divisionIds: Set<string>; teamIds: Set<string>; projectIds: Set<string> } {
    const matching = ctx.roleAssignments.filter((r) =>
      r.capabilities.includes(capability)
    );
    if (matching.length === 0) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Financial visibility requires explicit '${capability}' permission (PDR-10).`,
      });
    }
    let hasOrg = false;
    const divisionIds = new Set<string>();
    const teamIds = new Set<string>();
    const projectIds = new Set<string>();
    for (const r of matching) {
      if (r.scopeType === 'organisation' && r.scopeId === ctx.organisationId) {
        hasOrg = true;
      } else if (r.scopeType === 'division') {
        divisionIds.add(r.scopeId);
      } else if (r.scopeType === 'team') {
        teamIds.add(r.scopeId);
      } else if (r.scopeType === 'project') {
        projectIds.add(r.scopeId);
      }
    }
    return { hasOrg, divisionIds, teamIds, projectIds };
  }

  private getPeriodScale(period: string): number {
    if (period === 'today') return 0.05;
    if (period === 'week') return 0.25;
    return 1;
  }

  public getFinancialSummary(
    params?: { scopeType?: FinanceScopeType; scopeId?: string; period?: string },
    authContext?: MockAuthContext | null
  ): FinancialSummaryDto {
    const ctx = this.requireAuthContext(authContext);
    const scopes = this.getAuthorisedFinanceScopes(ctx, 'finance.view');
    const period = params?.period ?? 'month';
    const scale = this.getPeriodScale(period);
    const requestedScopeType: FinanceScopeType =
      params?.scopeType ?? (scopes.hasOrg ? 'organisation' : 'division');
    const requestedScopeId =
      params?.scopeId ??
      (requestedScopeType === 'organisation'
        ? ctx.organisationId!
        : Array.from(scopes.divisionIds)[0] ?? '');

    if (requestedScopeType === 'organisation') {
      if (!scopes.hasOrg) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: 'Organisation-wide financial summary requires organisation-scoped finance.view.',
        });
      }
      const divisionBreakdown: FinanceScopeBreakdownItem[] = DEV_DIVISION_FINANCE_FIXTURES.map(
        (d) => {
          const actual = Math.round(d.aggregateSalaryExpenditure * scale);
          const budget = Math.round(d.allocatedBudget * scale);
          return {
            scopeType: 'division',
            scopeId: d.divisionId,
            scopeName: d.divisionName,
            aggregateSalaryExpenditure: actual,
            allocatedBudget: budget,
            budgetUtilisationPct: budget > 0 ? Math.round((actual / budget) * 100) : null,
            recoveryPct: d.recoveryPct,
            staffCostSharePct: d.staffCostSharePct,
            headcount: d.headcount,
            availability: 'available',
          };
        }
      );
      const totalActual = divisionBreakdown.reduce(
        (sum, d) => sum + (d.aggregateSalaryExpenditure ?? 0),
        0
      );
      const totalBudget = divisionBreakdown.reduce((sum, d) => sum + (d.allocatedBudget ?? 0), 0);
      const totalHeadcount = divisionBreakdown.reduce((sum, d) => sum + (d.headcount ?? 0), 0);
      const avgRecovery = Math.round(
        divisionBreakdown.reduce((sum, d) => sum + (d.recoveryPct ?? 0), 0) /
          divisionBreakdown.length
      );
      const avgStaffShare = Math.round(
        divisionBreakdown.reduce((sum, d) => sum + (d.staffCostSharePct ?? 0), 0) /
          divisionBreakdown.length
      );
      return {
        organisationId: ctx.organisationId!,
        scopeType: 'organisation',
        scopeId: ctx.organisationId!,
        period,
        currency: 'INR',
        availability: 'available',
        isDevFixture: true,
        sourceLabel: DEV_FINANCE_SOURCE_LABEL,
        aggregateSalaryExpenditure: totalActual,
        allocatedBudget: totalBudget,
        budgetUtilisationPct: totalBudget > 0 ? Math.round((totalActual / totalBudget) * 100) : null,
        recoveryPct: avgRecovery,
        staffCostSharePct: avgStaffShare,
        headcount: totalHeadcount,
        divisionBreakdown,
      };
    }

    if (requestedScopeType === 'division') {
      if (!scopes.hasOrg && !scopes.divisionIds.has(requestedScopeId)) {
        throw new AppError({
          title: 'Forbidden',
          status: 403,
          detail: `Division '${requestedScopeId}' is outside your authorised financial scope.`,
        });
      }
      const div = DEV_DIVISION_FINANCE_FIXTURES.find((d) => d.divisionId === requestedScopeId);
      if (!div) {
        return {
          organisationId: ctx.organisationId!,
          scopeType: 'division',
          scopeId: requestedScopeId,
          period,
          currency: 'INR',
          availability: 'missing',
          isDevFixture: true,
          sourceLabel: DEV_FINANCE_SOURCE_LABEL,
          aggregateSalaryExpenditure: null,
          allocatedBudget: null,
          budgetUtilisationPct: null,
          recoveryPct: null,
          staffCostSharePct: null,
          headcount: null,
        };
      }
      const actual = Math.round(div.aggregateSalaryExpenditure * scale);
      const budget = Math.round(div.allocatedBudget * scale);
      return {
        organisationId: ctx.organisationId!,
        scopeType: 'division',
        scopeId: div.divisionId,
        period,
        currency: 'INR',
        availability: 'available',
        isDevFixture: true,
        sourceLabel: DEV_FINANCE_SOURCE_LABEL,
        aggregateSalaryExpenditure: actual,
        allocatedBudget: budget,
        budgetUtilisationPct: budget > 0 ? Math.round((actual / budget) * 100) : null,
        recoveryPct: div.recoveryPct,
        staffCostSharePct: div.staffCostSharePct,
        headcount: div.headcount,
        teamBreakdown: div.teams,
        projectBreakdown: div.projects,
      };
    }

    const parentDiv = DEV_DIVISION_FINANCE_FIXTURES.find((d) =>
      requestedScopeType === 'team'
        ? d.teams.some((t) => t.scopeId === requestedScopeId)
        : d.projects.some((p) => p.scopeId === requestedScopeId)
    );
    const isAuthorised =
      scopes.hasOrg ||
      (parentDiv && scopes.divisionIds.has(parentDiv.divisionId)) ||
      (requestedScopeType === 'team' && scopes.teamIds.has(requestedScopeId)) ||
      (requestedScopeType === 'project' && scopes.projectIds.has(requestedScopeId));
    if (!isAuthorised) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `${requestedScopeType} '${requestedScopeId}' is outside your authorised financial scope.`,
      });
    }
    const item =
      requestedScopeType === 'team'
        ? parentDiv?.teams.find((t) => t.scopeId === requestedScopeId)
        : parentDiv?.projects.find((p) => p.scopeId === requestedScopeId);
    if (!item) {
      return {
        organisationId: ctx.organisationId!,
        scopeType: requestedScopeType,
        scopeId: requestedScopeId,
        period,
        currency: 'INR',
        availability: 'missing',
        isDevFixture: true,
        sourceLabel: DEV_FINANCE_SOURCE_LABEL,
        aggregateSalaryExpenditure: null,
        allocatedBudget: null,
        budgetUtilisationPct: null,
        recoveryPct: null,
        staffCostSharePct: null,
        headcount: null,
      };
    }
    return {
      organisationId: ctx.organisationId!,
      scopeType: requestedScopeType,
      scopeId: requestedScopeId,
      period,
      currency: 'INR',
      availability: item.availability,
      isDevFixture: true,
      sourceLabel: DEV_FINANCE_SOURCE_LABEL,
      aggregateSalaryExpenditure:
        item.aggregateSalaryExpenditure !== null
          ? Math.round(item.aggregateSalaryExpenditure * scale)
          : null,
      allocatedBudget:
        item.allocatedBudget !== null ? Math.round(item.allocatedBudget * scale) : null,
      budgetUtilisationPct: item.budgetUtilisationPct,
      recoveryPct: item.recoveryPct,
      staffCostSharePct: item.staffCostSharePct,
      headcount: item.headcount,
    };
  }

  public getFinancialComparison(
    params?: { dimension?: 'division' | 'team' | 'project'; period?: string },
    authContext?: MockAuthContext | null
  ): FinancialCompareDto {
    const ctx = this.requireAuthContext(authContext);
    const scopes = this.getAuthorisedFinanceScopes(ctx, 'finance.compare');
    const dimension = params?.dimension ?? 'division';
    const period = params?.period ?? 'month';
    const scale = this.getPeriodScale(period);

    const authorisedDivs = DEV_DIVISION_FINANCE_FIXTURES.filter(
      (d) => scopes.hasOrg || scopes.divisionIds.has(d.divisionId)
    );
    const rows: FinancialCompareRowDto[] = [];
    if (dimension === 'division') {
      for (const d of authorisedDivs) {
        const actual = Math.round(d.aggregateSalaryExpenditure * scale);
        const budget = Math.round(d.allocatedBudget * scale);
        rows.push({
          entityId: d.divisionId,
          entityName: d.divisionName,
          scopeType: 'division',
          aggregateSalaryExpenditure: actual,
          allocatedBudget: budget,
          budgetUtilisationPct: budget > 0 ? Math.round((actual / budget) * 100) : null,
          recoveryPct: d.recoveryPct,
          staffCostSharePct: d.staffCostSharePct,
          availability: 'available',
        });
      }
    } else if (dimension === 'team') {
      for (const d of DEV_DIVISION_FINANCE_FIXTURES) {
        for (const t of d.teams) {
          if (scopes.hasOrg || scopes.divisionIds.has(d.divisionId) || scopes.teamIds.has(t.scopeId)) {
            rows.push({
              entityId: t.scopeId,
              entityName: t.scopeName,
              scopeType: 'team',
              aggregateSalaryExpenditure:
                t.aggregateSalaryExpenditure !== null
                  ? Math.round(t.aggregateSalaryExpenditure * scale)
                  : null,
              allocatedBudget:
                t.allocatedBudget !== null ? Math.round(t.allocatedBudget * scale) : null,
              budgetUtilisationPct: t.budgetUtilisationPct,
              recoveryPct: t.recoveryPct,
              staffCostSharePct: t.staffCostSharePct,
              availability: t.availability,
            });
          }
        }
      }
    } else {
      for (const d of DEV_DIVISION_FINANCE_FIXTURES) {
        for (const p of d.projects) {
          if (
            scopes.hasOrg ||
            scopes.divisionIds.has(d.divisionId) ||
            scopes.projectIds.has(p.scopeId)
          ) {
            rows.push({
              entityId: p.scopeId,
              entityName: p.scopeName,
              scopeType: 'project',
              aggregateSalaryExpenditure:
                p.aggregateSalaryExpenditure !== null
                  ? Math.round(p.aggregateSalaryExpenditure * scale)
                  : null,
              allocatedBudget:
                p.allocatedBudget !== null ? Math.round(p.allocatedBudget * scale) : null,
              budgetUtilisationPct: p.budgetUtilisationPct,
              recoveryPct: p.recoveryPct,
              staffCostSharePct: p.staffCostSharePct,
              availability: p.availability,
            });
          }
        }
      }
    }
    return {
      organisationId: ctx.organisationId!,
      dimension,
      period,
      currency: 'INR',
      availability: rows.length > 0 ? 'available' : 'missing',
      isDevFixture: true,
      sourceLabel: DEV_FINANCE_SOURCE_LABEL,
      rows,
    };
  }

  public getFinancialTrends(
    params?: { scopeType?: FinanceScopeType; scopeId?: string; period?: string },
    authContext?: MockAuthContext | null
  ): FinancialTrendsDto {
    const ctx = this.requireAuthContext(authContext);
    const scopes = this.getAuthorisedFinanceScopes(ctx, 'finance.trends');
    const period = params?.period ?? 'month';
    const scopeType: FinanceScopeType =
      params?.scopeType ?? (scopes.hasOrg ? 'organisation' : 'division');
    const scopeId =
      params?.scopeId ??
      (scopeType === 'organisation'
        ? ctx.organisationId!
        : Array.from(scopes.divisionIds)[0] ?? '');

    if (scopeType === 'organisation' && !scopes.hasOrg) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Organisation-wide financial trends require organisation-scoped finance.trends.',
      });
    }
    if (scopeType === 'division' && !scopes.hasOrg && !scopes.divisionIds.has(scopeId)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: `Division '${scopeId}' is outside your authorised financial trends scope.`,
      });
    }

    const baseDiv =
      scopeType === 'division'
        ? DEV_DIVISION_FINANCE_FIXTURES.find((d) => d.divisionId === scopeId)
        : null;
    if (scopeType === 'division' && !baseDiv) {
      return {
        organisationId: ctx.organisationId!,
        scopeType,
        scopeId,
        period,
        currency: 'INR',
        availability: 'missing',
        isDevFixture: true,
        sourceLabel: DEV_FINANCE_SOURCE_LABEL,
        points: [],
      };
    }

    const baseExpenditure = baseDiv
      ? baseDiv.aggregateSalaryExpenditure
      : DEV_DIVISION_FINANCE_FIXTURES.reduce((s, d) => s + d.aggregateSalaryExpenditure, 0);
    const baseBudget = baseDiv
      ? baseDiv.allocatedBudget
      : DEV_DIVISION_FINANCE_FIXTURES.reduce((s, d) => s + d.allocatedBudget, 0);
    const baseRecovery = baseDiv ? baseDiv.recoveryPct : 88;
    const baseStaffShare = baseDiv ? baseDiv.staffCostSharePct : 35;

    const labels = ['M-3', 'M-2', 'M-1', 'Current'];
    const points: FinancialTrendPointDto[] = labels.map((label, idx) => {
      const factor = 0.94 + idx * 0.02;
      const exp = Math.round(baseExpenditure * factor);
      return {
        label,
        dateIso: `2026-0${9 + idx}-01`,
        aggregateSalaryExpenditure: exp,
        budgetUtilisationPct: baseBudget > 0 ? Math.round((exp / baseBudget) * 100) : null,
        recoveryPct: Math.min(100, baseRecovery - 2 + idx),
        staffCostSharePct: Math.max(0, baseStaffShare + 1 - Math.floor(idx / 2)),
      };
    });

    return {
      organisationId: ctx.organisationId!,
      scopeType,
      scopeId,
      period,
      currency: 'INR',
      availability: 'available',
      isDevFixture: true,
      sourceLabel: DEV_FINANCE_SOURCE_LABEL,
      points,
    };
  }
}

export const mockTransport = new MockTransportService();
