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
import {
  initialMockTasks,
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

export interface MockAuthContext {
  userId?: string;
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
} from '@/contracts/models';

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
    TaskAttachment & { organisationId: string; uploadedByEmployeeId: string }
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
      designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
      checklistItems?: string[];
      attachmentIds?: string[];
      active: boolean;
      stoppedAtUtc?: string;
      stoppedBy?: string;
      occurrencesGenerated: number;
    }
  >();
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

  public getAttendanceKpis(authContext?: MockAuthContext | null): AttendanceKpis {
    const ctx = this.requireAuthContext(authContext);
    const canViewAtt = this.canAccessAny(
      ctx.roleAssignments,
      ['attendance.view', 'attendance.read_scope'],
      {
        organisationId: ctx.organisationId ?? null,
        activeOrganisationId: ctx.organisationId ?? null,
        scopeType: 'organisation',
      }
    );
    if (!canViewAtt) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to view organisation attendance summary.',
      });
    }
    return {
      totalRecords: 1050,
      uniqueEmployeeCount: 1050,
      present: 822,
      late: 137,
      absent: 46,
      leave: 45,
      off: 0,
      unknown: 0,
      unit: 'employees',
    };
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

    if (task.divisionName) {
      const div = this.divisions.find(
        (d) => d.name === task.divisionName && (d.organisationId ?? 'org-scipl') === resourceOrgId
      );
      if (
        div &&
        this.canAccessAny(assignments, taskCaps, {
          organisationId: resourceOrgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: div.id,
        })
      ) {
        return true;
      }
    }

    if (task.teamName) {
      const team = this.teams.find(
        (tm) => tm.name === task.teamName && (tm.organisationId ?? 'org-scipl') === resourceOrgId
      );
      if (
        team &&
        this.canAccessAny(assignments, taskCaps, {
          organisationId: resourceOrgId,
          activeOrganisationId: orgId,
          scopeType: 'team',
          scopeId: team.id,
        })
      ) {
        return true;
      }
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

    if (task.divisionName) {
      const div = this.divisions.find(
        (d) => d.name === task.divisionName && (d.organisationId ?? 'org-scipl') === resourceOrgId
      );
      if (
        div &&
        this.canAccessAny(assignments, capabilities, {
          organisationId: resourceOrgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: div.id,
        })
      ) {
        return true;
      }
    }

    if (task.teamName) {
      const tm = this.teams.find(
        (t) => t.name === task.teamName && (t.organisationId ?? 'org-scipl') === resourceOrgId
      );
      if (
        tm &&
        this.canAccessAny(assignments, capabilities, {
          organisationId: resourceOrgId,
          activeOrganisationId: orgId,
          scopeType: 'team',
          scopeId: tm.id,
        })
      ) {
        return true;
      }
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
      result = result.filter((t) => t.divisionName === div.name);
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
      result = result.filter((t) => t.teamName === team.name);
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
      result = result.filter((t) => t.projectName === project.name);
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
      candidates = candidates.filter((t) => t.divisionName === divName);
    }
    if (params?.divisionName) {
      candidates = candidates.filter((t) => t.divisionName === params.divisionName);
    }
    if (params?.teamId) {
      const teamName = this.teams.find((tm) => tm.id === params.teamId)?.name;
      candidates = candidates.filter((t) => t.teamName === teamName);
    }
    if (params?.projectId) {
      const projName = this.projects.find((p) => p.id === params.projectId)?.name;
      candidates = candidates.filter((t) => t.projectName === projName);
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
    meta: { name: string; sizeBytes: number; mimeType: string },
    authContext?: MockAuthContext | null
  ): TaskAttachment {
    const ctx = this.requireAuthContext(authContext);
    const trimmedName = meta.name?.trim();
    if (!trimmedName || !Number.isFinite(meta.sizeBytes) || meta.sizeBytes <= 0 || !meta.mimeType?.trim()) {
      throw new AppError({
        title: 'Validation Error',
        status: 400,
        detail: 'Valid attachment name, positive sizeBytes, and mimeType are required for upload.',
      });
    }
    const serverId = `srv_att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: TaskAttachment & { organisationId: string; uploadedByEmployeeId: string } = {
      id: serverId,
      taskId: '',
      name: trimmedName,
      sizeBytes: meta.sizeBytes,
      mimeType: meta.mimeType.trim(),
      scanStatus: 'Ready',
      uploadedAtUtc: new Date().toISOString(),
      organisationId: ctx.organisationId!,
      uploadedByEmployeeId: ctx.employeeId || ctx.userId || '',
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

  private validateDesignatedReviewers(
    designatedReviewers: Partial<Record<WorkflowStageCode, string>> | undefined,
    template: WorkflowTemplateDefinition,
    recipientEmployeeId: string,
    ctx: MockAuthContext
  ): void {
    if (!designatedReviewers) return;
    const orgId = ctx.organisationId!;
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

    let resolvedTeamName = employee.teamName;
    if (req.recipient.teamId) {
      const team = this.teams.find(
        (tm) => tm.id === req.recipient.teamId && (tm.organisationId ?? 'org-scipl') === ctx.organisationId
      );
      if (!team && employee.teamId !== req.recipient.teamId) {
        throw new AppError({
          title: 'Validation Error',
          status: 400,
          detail: `Unknown teamId '${req.recipient.teamId}' in recipient context.`,
        });
      }
      if (team) {
        resolvedTeamName = team.name;
      }
    }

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
      resolvedProjectName = project.name;
    }

    const template = getLatestWorkflowTemplate(req.workflowTemplateCode ?? 'general');
    this.validateDesignatedReviewers(req.designatedReviewers, template, employee.id, ctx);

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
      priority: req.priority,
      progressPercentage: 0,
      assignedBy: actor,
      assignedTo: {
        id: employee.id,
        name: employee.name,
        designation: employee.designation,
      },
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
    const template = getLatestWorkflowTemplate(req.workflowTemplateCode ?? 'general');
    for (const rec of req.recipients) {
      this.validateRecipientForAssignment(rec, ctx, ['tasks.assign']);
      this.validateDesignatedReviewers(req.designatedReviewers, template, rec.employeeId, ctx);
    }
    const scheduleId = `sched_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const frequency = req.schedule.frequency === 'Weekdays' ? 'Weekly' : req.schedule.frequency;
    const interval = req.schedule.interval || 1;
    const label = `${req.schedule.frequency} (Active)`;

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
      workflowTemplateCode: req.workflowTemplateCode,
      designatedReviewers: req.designatedReviewers,
      checklistItems: req.checklistItems,
      attachmentIds: req.attachmentIds,
      active: true,
      occurrencesGenerated: req.recipients.length,
    });

    const generatedTasks = req.recipients.map((rec) => {
      return this.createTaskWithCapabilities(
        {
          title: `[${req.schedule.frequency}] ${req.title}`,
          description: req.description,
          priority: req.priority,
          dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          estimatedDurationMinutes: req.estimatedDurationMinutes,
          workflowTemplateCode: req.workflowTemplateCode,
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

    return {
      scheduleId,
      message: `Recurring schedule activated with ${req.schedule.frequency} cadence. First occurrence dispatched.`,
      occurrencesGenerated: generatedTasks.length,
      tasks: generatedTasks,
    };
  }

  public generateNextRecurringOccurrence(
    scheduleId: string,
    authContext?: MockAuthContext | null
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
      taskSummary: canViewTasks
        ? this.getTaskSummary({ divisionId: resource.id }, ctx)
        : {
            total: 0,
            open: 0,
            closed: 0,
            hold: 0,
            reopened: 0,
            dueToday: 0,
            overdue: 0,
            completionPercentage: 0,
            asOfUtc: new Date().toISOString(),
          },
      attendanceSummary: canViewAttendance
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
      list = list.filter((e) => e.todayAttendance.toLowerCase() === filters.status?.toLowerCase());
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

  public listAuditLogs(authContext?: MockAuthContext | null) {
    const ctx = this.requireAuthContext(authContext);
    if (
      !hasAnyCapability(ctx.roleAssignments, 'admin.view', ctx.organisationId) &&
      !hasAnyCapability(ctx.roleAssignments, 'admin.manage', ctx.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Administrator permission required to view audit logs.',
      });
    }
    return [
      {
        id: 'aud_1',
        action: 'TASK_ASSIGNED',
        actor: 'Ashok Rao (MD)',
        target: 'Task: Monsoon Culvert Desilting (tsk_101)',
        timestampUtc: new Date(Date.now() - 3600000).toISOString(),
        ipAddress: '192.168.1.104',
        status: 'SUCCESS',
      },
      {
        id: 'aud_2',
        action: 'WORKSPACE_SWITCHED',
        actor: 'Ashok Rao (MD)',
        target: 'Workspace: Managing Director (1)',
        timestampUtc: new Date(Date.now() - 7200000).toISOString(),
        ipAddress: '192.168.1.104',
        status: 'SUCCESS',
      },
      {
        id: 'aud_3',
        action: 'ROLE_DELEGATION_UPDATED',
        actor: 'Sunita Patil (ED)',
        target: 'Delegation: Ward Operations Lead',
        timestampUtc: new Date(Date.now() - 86400000).toISOString(),
        ipAddress: '192.168.1.112',
        status: 'SUCCESS',
      },
    ];
  }

  public listRoleDelegations(authContext?: MockAuthContext | null) {
    const ctx = this.requireAuthContext(authContext);
    if (
      !hasAnyCapability(ctx.roleAssignments, 'admin.view', ctx.organisationId) &&
      !hasAnyCapability(ctx.roleAssignments, 'admin.manage', ctx.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Administrator permission required to view role delegations.',
      });
    }
    return [
      {
        id: 'del_1',
        delegatorId: 'emp_1',
        delegatorName: 'Rajesh Sharma',
        delegateeId: 'emp_10',
        delegateeName: 'Vikas Jadhav',
        scope: 'Ward Infrastructure & Civil',
        role: 'Acting Chief Engineer',
        validUntilUtc: new Date(Date.now() + 7 * 86400000).toISOString(),
        active: true,
      },
      {
        id: 'del_2',
        delegatorId: 'emp_2',
        delegatorName: 'Sunita Patil',
        delegateeId: 'emp_11',
        delegateeName: 'Snehal Deshmukh',
        scope: 'Water Supply & Quality',
        role: 'Acting Technical Director',
        validUntilUtc: new Date(Date.now() + 14 * 86400000).toISOString(),
        active: true,
      },
    ];
  }

  public getAttendanceRecords(
    statusOrParams?:
      | string
      | {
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
    const ctx = this.requireAuthContext(authContext);
    const orgId = ctx.organisationId!;
    const attCaps = ['attendance.view', 'attendance.read_scope'];
    const hasOrgAtt = this.canAccessAny(ctx.roleAssignments, attCaps, {
      organisationId: orgId,
      activeOrganisationId: orgId,
      scopeType: 'organisation',
    });
    const empId = ctx.employeeId || ctx.userId;

    let list = this.employees
      .filter((e) => {
        if ((e.organisationId ?? 'org-scipl') !== orgId) return false;
        if (hasOrgAtt) return true;
        return (
          this.canAccessAny(ctx.roleAssignments, attCaps, {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: e.divisionId,
          }) ||
          (e.id === empId &&
            this.canAccessAny(ctx.roleAssignments, attCaps, {
              organisationId: orgId,
              activeOrganisationId: orgId,
              scopeType: 'self',
              scopeId: empId,
            }))
        );
      })
      .map((e) => ({
        id: `att_rec_${e.id}`,
        employeeId: e.id,
        employeeName: e.name,
        employeeCode: e.employeeCode,
        teamName: e.teamName || 'General Operations',
        divisionName: e.divisionName,
        businessDate: new Date().toISOString().split('T')[0],
        checkInTime: e.todayAttendance === 'Absent' || e.todayAttendance === 'Leave' ? undefined : '09:12 AM',
        checkOutTime: e.todayAttendance === 'Present' ? '06:05 PM' : undefined,
        status: e.todayAttendance,
      }));
    if (params.divisionId) {
      const divName = this.divisions.find((d) => d.id === params.divisionId)?.name;
      if (divName) list = list.filter((r) => r.divisionName === divName);
    }
    if (params.teamId) {
      const teamName = this.teams.find((t) => t.id === params.teamId)?.name;
      if (teamName) list = list.filter((r) => r.teamName === teamName);
    }
    if (params.employeeId) {
      list = list.filter((r) => r.employeeId === params.employeeId);
    }
    if (params.query) {
      const q = params.query.toLowerCase();
      list = list.filter(
        (r) =>
          r.employeeName.toLowerCase().includes(q) ||
          r.employeeCode.toLowerCase().includes(q) ||
          r.teamName.toLowerCase().includes(q)
      );
    }
    if (params.status) {
      return list.filter((r) => r.status === params.status);
    }
    return list;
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
    const period = params?.period || 'month';

    const metricsCatalog: CompareAnalyticsResponse['metricsCatalog'] = [
      { key: 'completionPct', label: 'Completion Rate', unit: '%', targetValue: 85 },
      { key: 'openCount', label: 'Open Tasks', unit: 'count', targetValue: null },
      { key: 'attendancePct', label: 'Attendance Rate', unit: '%', targetValue: 90 },
    ];

    let rows: CompareAnalyticsResponse['rows'] = [];
    if (dimension === 'division') {
      rows = this.listDivisions(ctx).map((d) => {
        const attTotal = d.attendanceKpis.present + d.attendanceKpis.late + d.attendanceKpis.absent + d.attendanceKpis.leave;
        const attPct =
          attTotal > 0 ? Math.round(((d.attendanceKpis.present + d.attendanceKpis.late) / attTotal) * 100) : null;
        return {
          entityId: d.id,
          entityName: d.name,
          subtitle: `${d.peopleCount} staff`,
          metrics: {
            completionPct: d.taskKpis.total > 0 ? d.taskKpis.completionPercentage : null,
            openCount: d.taskKpis.open,
            attendancePct: attPct,
          },
        };
      });
    } else if (dimension === 'team') {
      rows = this.listTeams(undefined, ctx).map((t) => {
        const summary = this.getTaskSummary({ teamId: t.id }, ctx);
        return {
          entityId: t.id,
          entityName: t.name,
          subtitle: t.divisionName,
          metrics: {
            completionPct: summary.total > 0 ? summary.completionPercentage : null,
            openCount: summary.open,
            attendancePct: null,
          },
        };
      });
    } else {
      rows = this.listProjects(undefined, ctx).map((p) => {
        const summary = this.getTaskSummary({ projectId: p.id }, ctx);
        return {
          entityId: p.id,
          entityName: p.name,
          subtitle: p.divisionName,
          metrics: {
            completionPct: summary.total > 0 ? summary.completionPercentage : p.completionPercentage,
            openCount: summary.open,
            attendancePct: null,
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
    const period = params?.period || 'week';
    const points =
      period === 'month'
        ? [
            { label: 'Wk 1', value: 74, target: 85 },
            { label: 'Wk 2', value: 79, target: 85 },
            { label: 'Wk 3', value: 83, target: 85 },
            { label: 'Wk 4', value: 86, target: 85 },
          ]
        : [
            { label: 'Mon', value: 72, target: 85 },
            { label: 'Tue', value: 76, target: 85 },
            { label: 'Wed', value: 81, target: 85 },
            { label: 'Thu', value: 79, target: 85 },
            { label: 'Fri', value: 84, target: 85 },
          ];

    return {
      period,
      unit: '%',
      metricLabel: 'Task Completion Rate',
      targetLabel: 'Provisional Target: 85%',
      isProvisionalDevFixture: true,
      sourceLabel: 'Development Mock Dataset · Historical Series',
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
}

export const mockTransport = new MockTransportService();
