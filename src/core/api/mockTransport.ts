import { AppError } from '../errors/AppError';
import {
  canAccessResource,
  OrganisationalMemberships,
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

  // Tasks
  public listTasks(params?: {
    status?: string;
    priority?: string;
    assignedToId?: string;
    assignedById?: string;
    divisionId?: string;
    divisionName?: string;
    query?: string;
  }): TaskItem[] {
    let result = [...this.tasks];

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

  public getTask(id: string): TaskItem | undefined {
    return this.tasks.find((t) => t.id === id);
  }

  public createTask(req: TaskCreateRequest): TaskItem {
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

  public bulkCreateTasks(req: TaskBulkCreateRequest): TaskItem[] {
    return req.recipients.map((rec) =>
      this.createTask({
        title: req.title,
        description: req.description,
        priority: req.priority,
        dueAtUtc: req.dueAtUtc,
        estimatedDurationMinutes: req.estimatedDurationMinutes,
        attachmentIds: req.attachmentIds,
        recipient: rec,
      })
    );
  }

  public createRecurringTasks(req: RecurringTaskCreateRequest): {
    scheduleId: string;
    message: string;
    occurrencesGenerated: number;
    tasks: TaskItem[];
  } {
    const scheduleId = `sched_${Date.now()}`;
    const generatedTasks = req.recipients.map((rec) => {
      return this.createTask({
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
      });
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
    options?: { ifMatch?: string; idempotencyKey?: string }
  ): TaskItem {
    if (options?.idempotencyKey && this.actionIdempotencyCache.has(options.idempotencyKey)) {
      return this.actionIdempotencyCache.get(options.idempotencyKey)!;
    }

    const task = this.tasks.find((t) => t.id === taskId);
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

  public getTimeline(taskId: string): TimelineEvent[] {
    return this.timeline[taskId] || [];
  }

  public getComments(taskId: string): TaskComment[] {
    return this.comments[taskId] || [];
  }

  public addComment(taskId: string, content: string): TaskComment {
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
    let hasOrgScope = true;
    let hasAttendanceOrgScope = true;
    let hasPeopleOrgScope = true;

    if (authContext) {
      const orgId = authContext.organisationId ?? null;
      const assignments = authContext.roleAssignments;
      const memberships = authContext.memberships;

      hasOrgScope =
        canAccessResource(assignments, 'dashboard.view', {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        }) ||
        canAccessResource(assignments, 'divisions.view', {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        });

      hasAttendanceOrgScope = canAccessResource(assignments, 'attendance.view', {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      });

      hasPeopleOrgScope = canAccessResource(assignments, 'employees.read', {
        organisationId: orgId,
        activeOrganisationId: orgId,
        scopeType: 'organisation',
      });

      if (!hasOrgScope) {
        scopedDivisions = allDivisions.filter(
          (d) =>
            canAccessResource(assignments, 'divisions.view', {
              organisationId: orgId,
              activeOrganisationId: orgId,
              scopeType: 'division',
              scopeId: d.id,
            }) ||
            (Boolean(memberships?.divisionIds?.includes(d.id)) &&
              canAccessResource(assignments, 'dashboard.view', {
                organisationId: orgId,
                activeOrganisationId: orgId,
                scopeType: 'division',
                scopeId: d.id,
              }))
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
    const permittedDivisionNames = new Set(scopedDivisions.map((d) => d.name));

    const scopedTeams = this.listTeams(divisionId ? { divisionId } : undefined).filter((t) =>
      authContext && !hasOrgScope ? permittedDivisionIds.has(t.divisionId) : true
    );

    const scopedProjects = this.listProjects(divisionId ? { divisionId } : undefined).filter((p) =>
      authContext && !hasOrgScope ? permittedDivisionIds.has(p.divisionId) : true
    );

    const scopedPeople = this.listEmployees(divisionId ? { divisionId } : undefined)
      .filter((emp) => {
        if (!authContext) return true;
        if (hasPeopleOrgScope || hasOrgScope) return true;
        return (
          permittedDivisionIds.has(emp.divisionId) ||
          emp.id === authContext.employeeId ||
          emp.id === authContext.userId
        );
      })
      .slice(0, 6);

    const scopedTasks = this.listTasks({
      priority: 'Urgent',
      ...(selectedDivision ? { divisionName: selectedDivision.name } : {}),
    })
      .filter((t) => {
        if (!authContext || hasOrgScope) return true;
        return (
          (t.divisionName ? permittedDivisionNames.has(t.divisionName) : false) ||
          t.assignedTo.id === authContext.employeeId ||
          t.assignedBy.id === authContext.employeeId
        );
      })
      .slice(0, 3);

    const scopedTaskSummary = selectedDivision
      ? selectedDivision.taskKpis
      : hasOrgScope
      ? this.getTaskKpis()
      : {
          total: scopedDivisions.reduce((s, d) => s + d.taskKpis.total, 0),
          open: scopedDivisions.reduce((s, d) => s + d.taskKpis.open, 0),
          closed: scopedDivisions.reduce((s, d) => s + d.taskKpis.closed, 0),
          hold: scopedDivisions.reduce((s, d) => s + d.taskKpis.hold, 0),
          reopened: scopedDivisions.reduce((s, d) => s + d.taskKpis.reopened, 0),
          completionPercentage: 0,
        };
    if (!selectedDivision && !hasOrgScope && scopedTaskSummary.total > 0) {
      scopedTaskSummary.completionPercentage = Math.round(
        (scopedTaskSummary.closed / scopedTaskSummary.total) * 100
      );
    }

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

    const scopedAttendanceSummary = selectedDivision
      ? selectedDivision.attendanceKpis
      : hasAttendanceOrgScope || hasOrgScope
      ? this.getAttendanceKpis()
      : emptyAttendance;

    const scopedPerformers = hasOrgScope
      ? mockPerformerCategories
      : mockPerformerCategories.filter((p) =>
          p.divisionId ? permittedDivisionIds.has(p.divisionId) : false
        );

    return {
      period,
      asOfUtc: new Date().toISOString(),
      taskSummary: scopedTaskSummary,
      attendanceSummary: scopedAttendanceSummary,
      dailySummary: this.getDailySummary(),
      divisions: scopedDivisions,
      teams: scopedTeams,
      projects: scopedProjects,
      people: scopedPeople,
      needsAttention: scopedTasks,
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
      const hasOrgEmployees =
        canAccessResource(authContext.roleAssignments, 'employees.read', {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        }) ||
        canAccessResource(authContext.roleAssignments, 'dashboard.view', {
          organisationId: orgId,
          activeOrganisationId: orgId,
          scopeType: 'organisation',
        });

      if (!hasOrgEmployees) {
        const permittedDivisionIds = new Set(
          mockDivisions
            .filter(
              (d) =>
                canAccessResource(authContext.roleAssignments, 'employees.read', {
                  organisationId: orgId,
                  activeOrganisationId: orgId,
                  scopeType: 'division',
                  scopeId: d.id,
                }) ||
                canAccessResource(authContext.roleAssignments, 'divisions.view', {
                  organisationId: orgId,
                  activeOrganisationId: orgId,
                  scopeType: 'division',
                  scopeId: d.id,
                }) ||
                Boolean(authContext.memberships?.divisionIds?.includes(d.id))
            )
            .map((d) => d.id)
        );
        list = list.filter(
          (e) =>
            permittedDivisionIds.has(e.divisionId) ||
            e.id === authContext.employeeId ||
            e.id === authContext.userId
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
