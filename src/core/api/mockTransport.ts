import { AppError } from '../errors/AppError';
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
  mockWorkspaces,
  mockNotifications,
  mockPerformerCategories,
} from './mockFixtures';

export interface MockAuthContext {
  userId?: string;
  employeeId?: string;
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
  TaskComment,
  TimelineEvent,
  DailySummary,
  TaskKpis,
  TaskSummaryResponse,
  AttendanceKpis,
  AttendanceRecord,
  NotificationItem,
  EmployeeItem,
  TeamItem,
  ProjectItem,
  CursorPage,
  DashboardResponse,
  DivisionOverviewResponse,
  Workspace,
} from '@/contracts/models';

class MockTransportService {
  private tasks: TaskItem[] = [...initialMockTasks];
  private notifications: NotificationItem[] = [...mockNotifications];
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

  public getAttendanceKpis(): AttendanceKpis {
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

  private canAccessAny(
    assignments: readonly ScopedRoleAssignment[],
    capabilities: readonly string[],
    context: ResourceAccessContext
  ): boolean {
    return capabilities.some((cap) => canAccessResource(assignments, cap, context));
  }

  private canViewTask(task: TaskItem, authContext?: MockAuthContext | null): boolean {
    if (!authContext) return true;
    const orgId = authContext.organisationId ?? null;
    const assignments = authContext.roleAssignments;
    const taskCaps = ['tasks.view', 'tasks.read'];

    if (
      this.canAccessAny(assignments, taskCaps, {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      })
    ) {
      return true;
    }

    if (task.divisionName) {
      const div = mockDivisions.find((d) => d.name === task.divisionName);
      if (
        div &&
        this.canAccessAny(assignments, taskCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'division',
          scopeId: div.id,
        })
      ) {
        return true;
      }
    }

    if (task.teamName) {
      const team = mockTeams.find((tm) => tm.name === task.teamName);
      if (
        team &&
        this.canAccessAny(assignments, taskCaps, {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'team',
          scopeId: team.id,
        })
      ) {
        return true;
      }
    }

    const empId = authContext.employeeId || authContext.userId;
    if (
      empId &&
      (task.assignedTo.id === empId || task.assignedBy.id === empId) &&
      this.canAccessAny(assignments, [...taskCaps, 'tasks.read.self'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'self',
        scopeId: empId,
      })
    ) {
      return true;
    }

    return false;
  }

  // Tasks
  public listTasks(
    params?: {
      status?: string;
      priority?: string;
      assignedToId?: string;
      assignedById?: string;
      divisionId?: string;
      divisionName?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskItem[] {
    let result = this.tasks.filter((t) => this.canViewTask(t, authContext));

    if (params?.divisionId) {
      const div = mockDivisions.find((d) => d.id === params.divisionId);
      if (div) {
        result = result.filter((t) => t.divisionName === div.name);
      }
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

    return result;
  }

  public getTaskSummary(
    params?: {
      status?: string;
      priority?: string;
      assignedToId?: string;
      assignedById?: string;
      divisionId?: string;
      divisionName?: string;
      query?: string;
    },
    authContext?: MockAuthContext | null
  ): TaskSummaryResponse {
    const authorized = this.listTasks(params, authContext);
    const total = authorized.length;
    const closed = authorized.filter((t) => t.status === 'Closed').length;
    const open = total - closed;
    const hold = authorized.filter((t) => t.status === 'Hold').length;
    const reopened = authorized.filter((t) => t.status === 'Reopened').length;

    const nowMs = Date.now();
    const todayStr = new Date(nowMs).toISOString().split('T')[0];
    let dueToday = 0;
    let overdue = 0;
    for (const t of authorized) {
      if (t.status === 'Closed') continue;
      const dueMs = new Date(t.dueAtUtc).getTime();
      if (!Number.isNaN(dueMs)) {
        if (dueMs < nowMs) {
          overdue++;
        } else if (new Date(dueMs).toISOString().split('T')[0] === todayStr) {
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

  public getTask(id: string, authContext?: MockAuthContext | null): TaskItem | undefined {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return undefined;
    if (authContext && !this.canViewTask(task, authContext)) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'Access to this task is outside your authorised scope.',
      });
    }
    return task;
  }

  public createTask(req: TaskCreateRequest, authContext?: MockAuthContext | null): TaskItem {
    if (
      authContext &&
      !hasAnyCapability(authContext.roleAssignments, 'tasks.assign', authContext.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to assign tasks.',
      });
    }
    const employee =
      mockEmployees.find((e) => e.id === req.recipient.employeeId) ||
      mockEmployees[0];

    const newTask: TaskItem = {
      id: `tsk_${Date.now()}`,
      title: req.title,
      description: req.description,
      status: 'Assigned',
      priority: req.priority,
      progressPercentage: 0,
      assignedBy: {
        id: 'emp_1',
        name: 'Ashok Rao',
        designation: 'Managing Director',
      },
      assignedTo: {
        id: employee.id,
        name: employee.name,
        designation: employee.designation,
      },
      teamName: employee.teamName,
      divisionName: employee.divisionName,
      dueAtUtc: req.dueAtUtc,
      assignedAtUtc: new Date().toISOString(),
      estimatedDurationMinutes: req.estimatedDurationMinutes || 60,
      allowedActions: ['start', 'reassign'],
      attachmentsCount: req.attachmentIds?.length || 0,
      commentsCount: 0,
      rowVersion: `RV_${Date.now()}`,
    };

    this.tasks.unshift(newTask);

    // Initial timeline
    this.timeline[newTask.id] = [
      {
        id: `tl_${Date.now()}`,
        taskId: newTask.id,
        action: 'Assigned',
        actor: newTask.assignedBy,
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
    if (
      authContext &&
      !hasAnyCapability(authContext.roleAssignments, 'tasks.assign.bulk', authContext.organisationId) &&
      !hasAnyCapability(authContext.roleAssignments, 'tasks.assign_bulk', authContext.organisationId) &&
      !hasAnyCapability(authContext.roleAssignments, 'tasks.assign', authContext.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to assign bulk tasks.',
      });
    }
    return req.recipients.map((rec) =>
      this.createTask(
        {
          title: req.title,
          description: req.description,
          priority: req.priority,
          dueAtUtc: req.dueAtUtc,
          estimatedDurationMinutes: req.estimatedDurationMinutes,
          attachmentIds: req.attachmentIds,
          recipient: rec,
        },
        authContext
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
    if (
      authContext &&
      !hasAnyCapability(authContext.roleAssignments, 'tasks.assign', authContext.organisationId)
    ) {
      throw new AppError({
        title: 'Forbidden',
        status: 403,
        detail: 'You do not have permission to create recurring tasks.',
      });
    }
    const scheduleId = `sched_${Date.now()}`;
    const generatedTasks = req.recipients.map((rec) => {
      return this.createTask(
        {
          title: `[${req.schedule.frequency}] ${req.title}`,
          description: req.description,
          priority: req.priority,
          dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
          estimatedDurationMinutes: req.estimatedDurationMinutes,
          recipient: rec,
          recurrence: {
            frequency: req.schedule.frequency === 'Weekdays' ? 'Weekly' : req.schedule.frequency,
            interval: req.schedule.interval || 1,
          },
        },
        authContext
      );
    });

    return {
      scheduleId,
      message: `Recurring schedule activated with ${req.schedule.frequency} cadence. First occurrence dispatched.`,
      occurrencesGenerated: generatedTasks.length,
      tasks: generatedTasks,
    };
  }

  private actionIdempotencyCache = new Map<string, TaskItem>();

  public executeTaskAction(
    taskId: string,
    req: TaskActionRequest,
    options?: { ifMatch?: string; idempotencyKey?: string },
    authContext?: MockAuthContext | null
  ): TaskItem {
    if (options?.idempotencyKey && this.actionIdempotencyCache.has(options.idempotencyKey)) {
      return this.actionIdempotencyCache.get(options.idempotencyKey)!;
    }

    const task = this.getTask(taskId, authContext);
    if (!task) {
      throw new AppError({
        title: 'Not Found',
        status: 404,
        detail: `Task ${taskId} not found`,
      });
    }

    if (options?.ifMatch !== undefined && options.ifMatch !== task.rowVersion) {
      throw new AppError({
        title: 'Concurrency Conflict',
        status: 409,
        detail: `Task rowVersion mismatch: expected ${task.rowVersion}, got ${options.ifMatch}`,
      });
    }

    const actor = {
      id: 'emp_1',
      name: 'Ashok Rao',
      designation: 'Managing Director',
    };

    switch (req.code) {
      case 'start':
        task.status = 'InProgress';
        task.progressPercentage = 10;
        task.allowedActions = ['progress', 'block', 'submit', 'reassign'];
        break;
      case 'progress':
        task.progressPercentage = req.progress ?? Math.min(100, task.progressPercentage + 20);
        break;
      case 'block':
        task.status = 'Hold';
        task.allowedActions = ['resume', 'reassign'];
        break;
      case 'resume':
        task.status = 'InProgress';
        task.allowedActions = ['progress', 'block', 'submit', 'reassign'];
        break;
      case 'submit':
        task.status = 'InReview';
        task.progressPercentage = 100;
        task.allowedActions = ['approveReview', 'rejectReview'];
        break;
      case 'approveReview':
        task.status = 'QA';
        task.allowedActions = ['passQA', 'failQA'];
        break;
      case 'rejectReview':
      case 'requestChanges':
        task.status = 'Reopened';
        task.progressPercentage = 75;
        task.allowedActions = ['start', 'progress', 'block', 'submit', 'reassign'];
        break;
      case 'passQA':
        task.status = 'Closed';
        task.allowedActions = ['reopen'];
        break;
      case 'failQA':
        task.status = 'Reopened';
        task.allowedActions = ['start', 'progress', 'reassign'];
        break;
      case 'close':
        task.status = 'Closed';
        task.allowedActions = ['reopen'];
        break;
      case 'reopen':
        task.status = 'Reopened';
        task.allowedActions = ['start', 'progress', 'reassign'];
        break;
      case 'reassign':
        if (req.recipient?.employeeId) {
          const newEmp = mockEmployees.find((e) => e.id === req.recipient?.employeeId);
          if (newEmp) {
            task.assignedTo = {
              id: newEmp.id,
              name: newEmp.name,
              designation: newEmp.designation,
            };
            task.teamName = newEmp.teamName;
          }
        }
        break;
    }

    task.rowVersion = `RV_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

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

    if (options?.idempotencyKey) {
      this.actionIdempotencyCache.set(options.idempotencyKey, { ...task });
    }

    return task;
  }

  public getTimeline(taskId: string, authContext?: MockAuthContext | null): TimelineEvent[] {
    if (authContext) {
      const task = this.getTask(taskId, authContext);
      if (!task) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
      }
    }
    return this.timeline[taskId] || [];
  }

  public getComments(taskId: string, authContext?: MockAuthContext | null): TaskComment[] {
    if (authContext) {
      const task = this.getTask(taskId, authContext);
      if (!task) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
      }
    }
    return this.comments[taskId] || [];
  }

  public addComment(
    taskId: string,
    content: string,
    authContext?: MockAuthContext | null
  ): TaskComment {
    if (authContext) {
      const task = this.getTask(taskId, authContext);
      if (!task) {
        throw new AppError({ title: 'Not Found', status: 404, detail: `Task ${taskId} not found` });
      }
    }
    const newComment: TaskComment = {
      id: `c_${Date.now()}`,
      taskId,
      author: {
        id: 'emp_1',
        name: 'Ashok Rao',
        designation: 'Managing Director',
      },
      content,
      createdAtUtc: new Date().toISOString(),
    };

    if (!this.comments[taskId]) {
      this.comments[taskId] = [];
    }
    this.comments[taskId].push(newComment);

    const task = this.tasks.find((t) => t.id === taskId);
    if (task) {
      task.commentsCount = this.comments[taskId].length;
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
    const allDivisions = this.listDivisions();
    let scopedDivisions = allDivisions;
    let canViewOrgDivisions = true;
    let canViewOrgTeams = true;
    let canViewOrgProjects = true;
    let canViewOrgAttendance = true;
    let canViewOrgTasks = true;

    if (authContext) {
      const orgId = authContext.organisationId ?? null;
      const assignments = authContext.roleAssignments;

      canViewOrgDivisions = this.canAccessAny(assignments, ['divisions.view', 'divisions.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      });

      canViewOrgTeams =
        this.canAccessAny(assignments, ['teams.view', 'teams.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        }) || canViewOrgDivisions;

      canViewOrgProjects =
        this.canAccessAny(assignments, ['projects.view', 'projects.read'], {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        }) || canViewOrgDivisions;

      canViewOrgAttendance = this.canAccessAny(
        assignments,
        ['attendance.view', 'attendance.read_scope'],
        {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        }
      );

      canViewOrgTasks = this.canAccessAny(assignments, ['tasks.view', 'tasks.read'], {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      });

      if (!canViewOrgDivisions) {
        scopedDivisions = allDivisions.filter((d) =>
          this.canAccessAny(assignments, ['divisions.view', 'divisions.read'], {
            organisationId: orgId,
            activeOrganisationId: orgId,
            scopeType: 'division',
            scopeId: d.id,
          })
        );
      }

      if (divisionId && !scopedDivisions.some((d) => d.id === divisionId)) {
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

    const scopedTeams = this.listTeams(divisionId ? { divisionId } : undefined).filter((t) => {
      if (!authContext || canViewOrgTeams) return true;
      return (
        permittedDivisionIds.has(t.divisionId) ||
        this.canAccessAny(authContext.roleAssignments, ['teams.view', 'teams.read'], {
          organisationId: authContext.organisationId ?? null,
          activeOrganisationId: authContext.organisationId ?? null,
          scopeType: 'team',
          scopeId: t.id,
        })
      );
    });

    const scopedProjects = this.listProjects(divisionId ? { divisionId } : undefined).filter((p) => {
      if (!authContext || canViewOrgProjects) return true;
      return (
        permittedDivisionIds.has(p.divisionId) ||
        this.canAccessAny(authContext.roleAssignments, ['projects.view', 'projects.read'], {
          organisationId: authContext.organisationId ?? null,
          activeOrganisationId: authContext.organisationId ?? null,
          scopeType: 'project',
          scopeId: p.id,
        })
      );
    });

    // Enforce explicit employees.view / employees.read permission via listEmployees
    const scopedPeople = this.listEmployees(
      divisionId ? { divisionId } : undefined,
      authContext
    ).slice(0, 6);

    const scopedUrgentTasks = this.listTasks(
      {
        priority: 'Urgent',
        ...(selectedDivision ? { divisionName: selectedDivision.name } : {}),
      },
      authContext
    ).slice(0, 3);

    const allAuthorisedTasks = this.listTasks(
      selectedDivision ? { divisionName: selectedDivision.name } : undefined,
      authContext
    );

    const scopedTaskSummary: TaskKpis = selectedDivision && canViewOrgTasks
      ? selectedDivision.taskKpis
      : canViewOrgTasks && !authContext
      ? this.getTaskKpis()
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
        authContext &&
        this.canAccessAny(authContext.roleAssignments, ['attendance.view', 'attendance.read_scope'], {
          organisationId: authContext.organisationId ?? null,
          activeOrganisationId: authContext.organisationId ?? null,
          scopeType: 'division',
          scopeId: selectedDivision.id,
        })
    );

    const scopedAttendanceSummary = selectedDivision
      ? canViewOrgAttendance || canViewSelectedDivisionAttendance || !authContext
        ? selectedDivision.attendanceKpis
        : emptyAttendance
      : canViewOrgAttendance || !authContext
      ? this.getAttendanceKpis()
      : emptyAttendance;

    const scopedPerformers =
      !authContext ||
      this.canAccessAny(authContext.roleAssignments, ['dashboard.view'], {
        organisationId: authContext.organisationId ?? null,
        activeOrganisationId: authContext.organisationId ?? null,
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
    period: 'today' | 'week' | 'month' | 'custom' = 'today'
  ): DivisionOverviewResponse {
    const resource = mockDivisions.find((d) => d.id === divisionId) || mockDivisions[0];
    const people = this.listEmployees({ divisionId: resource.id });
    const teams = this.listTeams({ divisionId: resource.id });
    const projects = this.listProjects({ divisionId: resource.id });
    const tasks = this.tasks.filter((t) => t.divisionName === resource.name);
    const leaders = people.filter((p) => p.id === resource.leader.id);

    return {
      resource,
      period,
      asOfUtc: new Date().toISOString(),
      taskSummary: resource.taskKpis,
      attendanceSummary: resource.attendanceKpis,
      leaders:
        leaders.length > 0
          ? leaders
          : [
              {
                id: resource.leader.id,
                employeeCode: 'SC-LEAD',
                name: resource.leader.name,
                designation: resource.leader.designation || 'Division Head',
                divisionId: resource.id,
                divisionName: resource.name,
                todayAttendance: 'Present',
                openTasksCount: resource.taskKpis.open,
                closedTasksCount: resource.taskKpis.closed,
              },
            ],
      people,
      teams,
      projects,
      tasks,
    };
  }

  // Organisation
  public listDivisions() {
    return mockDivisions;
  }

  public listTeams(filters?: { divisionId?: string; query?: string }): TeamItem[] {
    let list = [...mockTeams];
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

  public listProjects(filters?: { divisionId?: string; query?: string }): ProjectItem[] {
    let list = [...mockProjects];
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
    let list = [...mockEmployees];
    if (authContext) {
      const orgId = authContext.organisationId ?? null;
      const empCaps = ['employees.read', 'employees.view'];
      const hasOrgEmployees = this.canAccessAny(authContext.roleAssignments, empCaps, {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      });

      if (!hasOrgEmployees) {
        const empId = authContext.employeeId || authContext.userId;
        const canSelfRead = Boolean(
          empId &&
            this.canAccessAny(authContext.roleAssignments, empCaps, {
              organisationId: orgId,
              activeOrganisationId: orgId,
              scopeType: 'self',
              scopeId: empId,
            })
        );
        const permittedDivisionIds = new Set(
          mockDivisions
            .filter((d) =>
              this.canAccessAny(authContext.roleAssignments, empCaps, {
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

  public listWorkspacesForUser(userId?: string): Workspace[] {
    if (userId === 'emp_101') {
      return [
        {
          ...mockWorkspaces[1],
          workspaceId: '2',
          roleCode: 'TeamLead',
          roleLabel: 'Assistant Engineer - Ward 12',
        },
      ];
    }
    if (userId === 'emp_102') {
      return [
        {
          workspaceId: '3',
          roleCode: 'QA',
          roleLabel: 'Quality Officer - Water Supply',
          scopeKind: 'Division',
          scopeId: '2',
          permissionVersion: '1',
          capabilities: [
            'dashboard.read',
            'tasks.read',
            'tasks.review',
            'tasks.close',
            'attendance.read_scope',
            'projects.read',
            'employees.read',
          ],
          dashboardWidgets: ['taskKpis', 'dailySummary', 'attendanceOverview', 'peopleRail'],
        },
      ];
    }
    return mockWorkspaces;
  }

  public getEmployee(id: string): EmployeeItem | undefined {
    return mockEmployees.find((e) => e.id === id);
  }

  public getTeam(id: string): TeamItem | undefined {
    return mockTeams.find((t) => t.id === id);
  }

  public getProject(id: string): ProjectItem | undefined {
    return mockProjects.find((p) => p.id === id);
  }

  public listAuditLogs() {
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

  public listRoleDelegations() {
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

  public listWorkspaces() {
    return mockWorkspaces;
  }

  public getAttendanceRecords(status?: string): AttendanceRecord[] {
    const list = mockEmployees.map((e) => ({
      id: `att_rec_${e.id}`,
      employeeId: e.id,
      employeeName: e.name,
      employeeCode: e.employeeCode,
      teamName: e.teamName || 'General Operations',
      divisionName: e.divisionName,
      businessDate: new Date().toISOString().split('T')[0],
      checkInTime: e.todayAttendance === 'Absent' ? undefined : '09:12 AM',
      checkOutTime: undefined,
      status: e.todayAttendance,
    }));
    if (status) {
      return list.filter((r) => r.status === status);
    }
    return list;
  }

  // Notifications
  public listNotifications(filters?: { unreadOnly?: boolean; actionableOnly?: boolean }): NotificationItem[] {
    let result = [...this.notifications];
    if (filters?.unreadOnly) {
      result = result.filter((n) => !n.isRead);
    }
    if (filters?.actionableOnly) {
      result = result.filter((n) => n.actionable);
    }
    return result;
  }

  public getUnreadNotificationCount(): number {
    return this.notifications.filter((n) => !n.isRead).length;
  }

  public markNotificationAsRead(id: string): NotificationItem {
    const notif = this.notifications.find((n) => n.id === id);
    if (notif) {
      notif.isRead = true;
    }
    return notif || this.notifications[0];
  }

  public markAllNotificationsAsRead(): { count: number } {
    let count = 0;
    this.notifications.forEach((n) => {
      if (!n.isRead) {
        n.isRead = true;
        count++;
      }
    });
    return { count };
  }

  public executeNotificationAction(
    id: string,
    actionCode: TaskActionCode
  ): { notification: NotificationItem; task: TaskItem } {
    const notif = this.markNotificationAsRead(id);
    if (!notif) {
      throw new Error(`Notification ${id} not found`);
    }
    const task = this.executeTaskAction(notif.entityId, { code: actionCode });
    notif.actionable = false;
    notif.allowedActions = [];
    return { notification: notif, task };
  }
}

export const mockTransport = new MockTransportService();
