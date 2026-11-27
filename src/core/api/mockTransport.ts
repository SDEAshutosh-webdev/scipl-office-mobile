import {
  initialMockTasks,
  mockDivisions,
  mockTeams,
  mockProjects,
  mockEmployees,
  mockWorkspaces,
  mockNotifications,
} from './mockFixtures';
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
    query?: string;
  }): TaskItem[] {
    let result = [...this.tasks];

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

  public executeTaskAction(taskId: string, req: TaskActionRequest): TaskItem {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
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
        task.progressPercentage = req.progressPercentage ?? Math.min(100, task.progressPercentage + 20);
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
        task.allowedActions = ['qaPass', 'qaFail'];
        break;
      case 'rejectReview':
        task.status = 'InProgress';
        task.progressPercentage = 75;
        task.allowedActions = ['progress', 'block', 'submit', 'reassign'];
        break;
      case 'qaPass':
        task.status = 'Closed';
        task.allowedActions = ['reopen'];
        break;
      case 'qaFail':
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
        if (req.newAssigneeId) {
          const newEmp = mockEmployees.find((e) => e.id === req.newAssigneeId);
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

    task.rowVersion = `RV_${Date.now()}`;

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

  // Organisation
  public listDivisions() {
    return mockDivisions;
  }

  public listTeams() {
    return mockTeams;
  }

  public listProjects() {
    return mockProjects;
  }

  public listEmployees() {
    return mockEmployees;
  }

  public listWorkspaces() {
    return mockWorkspaces;
  }

  public getAttendanceRecords(): AttendanceRecord[] {
    return mockEmployees.map((e) => ({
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
