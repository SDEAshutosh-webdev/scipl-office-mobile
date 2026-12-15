import type {
  TaskWorkflowSnapshot,
  WorkflowStageCode,
  WorkflowTemplateCode,
} from '@/shared/workflow/workflow.types';

export type TaskStatus =
  | 'Assigned'
  | 'InProgress'
  | 'Hold'
  | 'InReview'
  | 'QA'
  | 'QAPassed'
  | 'Closed'
  | 'Cancelled'
  | 'Reopened';

export type TaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type TaskActionCode =
  | 'accept'
  | 'start'
  | 'progress'
  | 'block'
  | 'unblock'
  | 'resume'
  | 'submit'
  | 'pass'
  | 'reject'
  | 'approveReview'
  | 'rejectReview'
  | 'passQA'
  | 'failQA'
  | 'close'
  | 'requestChanges'
  | 'reopen'
  | 'reassign'
  | 'comment'
  | 'attach'
  | 'check'
  | 'requestHold'
  | 'approveHold'
  | 'denyHold'
  | 'hold'
  | 'requestExtension'
  | 'approveExtension'
  | 'denyExtension'
  | 'extend'
  | 'cancel'
  | 'remind'
  | 'stopRepeat';

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
  asOfUtc: string;
}

export interface AuthUserIdentity {
  id: string;
  name: string;
  phone?: string;
  designation?: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  workspaceSelectionRequired: boolean;
  user?: AuthUserIdentity;
}

export interface Workspace {
  workspaceId: string;
  roleCode: string;
  roleLabel: string;
  scopeKind: 'Global' | 'Division' | 'Team' | 'Project';
  scopeId?: string;
  permissionVersion: string;
  capabilities: string[];
  dashboardWidgets: string[];
}

export interface TaskKpis {
  total: number | null;
  open: number;
  closed: number;
  hold: number | null;
  reopened: number | null;
  completionPercentage: number;
}

export interface TaskSummaryResponse extends TaskKpis {
  dueToday: number;
  overdue: number;
  asOfUtc: string;
}

export interface AttendanceKpis {
  totalRecords: number;
  uniqueEmployeeCount: number;
  present: number;
  late: number;
  absent: number;
  leave: number;
  off: number;
  unknown: number;
  unit: 'employees' | 'employee-days';
}

export interface DailySummary {
  assignedToday: number;
  dueToday: number;
  myActions: number;
}

export interface TaskActor {
  id: string;
  name: string;
  designation?: string;
  avatarUrl?: string;
}

export interface TaskRecipient {
  employeeId: string;
  employeeName: string;
  divisionId?: string;
  divisionName?: string;
  teamId?: string;
  teamName?: string;
  projectId?: string;
  projectName?: string;
}

export type TaskType = 'general' | 'office' | 'it' | 'qa' | 'survey' | 'support';

export interface TaskItem {
  id: string;
  organisationId?: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  progressPercentage: number;
  assignedBy: TaskActor;
  assignedTo: TaskActor;
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  teamName?: string;
  projectName?: string;
  divisionName?: string;
  dueAtUtc: string;
  assignedAtUtc: string;
  estimatedDurationMinutes?: number;
  allowedActions: TaskActionCode[];
  attachmentsCount: number;
  attachments?: TaskAttachment[];
  commentsCount: number;
  rowVersion: string;
  isQueued?: boolean;
  recurrenceLabel?: string;
  recurrenceScheduleId?: string;
  recurrenceStoppedAtUtc?: string;
  isReopened?: boolean;
  reopenedCount?: number;
  assignmentBatchId?: string | null;
  taskType?: TaskType;
  suggestedPriority?: TaskPriority;
  isPriorityOverridden?: boolean;
  priorityOverrideReason?: string;
  isWorkflowOverridden?: boolean;
  workflowOverrideReason?: string;
  workflowSnapshot?: TaskWorkflowSnapshot;
}

export interface TaskCreateRequest {
  title: string;
  description: string;
  priority?: TaskPriority;
  taskType?: TaskType;
  priorityOverrideReason?: string;
  workflowOverrideReason?: string;
  dueAtUtc: string;
  estimatedDurationMinutes?: number;
  attachmentIds?: string[];
  assignmentBatchId?: string | null;
  workflowTemplateCode?: WorkflowTemplateCode;
  designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
  checklistItems?: string[];
  recipient: {
    employeeId: string;
    divisionId?: string;
    teamId?: string;
    projectId?: string;
  };
  recurrence?: {
    frequency: 'Once' | 'Daily' | 'Weekly' | 'Monthly';
    interval?: number;
  };
}

export interface TaskBulkCreateRequest {
  title: string;
  description: string;
  priority: TaskPriority;
  dueAtUtc: string;
  estimatedDurationMinutes?: number;
  attachmentIds?: string[];
  workflowTemplateCode?: WorkflowTemplateCode;
  designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
  checklistItems?: string[];
  recipients: Array<{
    employeeId: string;
    divisionId?: string;
    teamId?: string;
    projectId?: string;
  }>;
}

export interface TaskActionRequest {
  code: TaskActionCode;
  reason?: string;
  progress?: number;
  checklistItemId?: string;
  completed?: boolean;
  requestedDueAtUtc?: string;
  requestId?: string;
  attachmentId?: string;
  attachment?: {
    id: string;
    name: string;
    sizeBytes?: number;
    mimeType?: string;
  };
  recipient?: {
    employeeId: string;
    divisionId?: string;
    teamId?: string;
    projectId?: string;
  };
}

export interface ReviewQueueSummaryResponse {
  totalPending: number;
  reviewStageCount: number;
  qaStageCount: number;
  approvalStageCount: number;
  verificationStageCount: number;
  pendingHoldRequestsCount: number;
  pendingExtensionRequestsCount: number;
}

export type CompareDimension = 'division' | 'team' | 'project';

export interface CompareMetricDefinition {
  key: string;
  label: string;
  unit: '%' | 'count' | 'hrs';
  targetValue?: number | null;
}

export interface CompareEntityRow {
  entityId: string;
  entityName: string;
  subtitle?: string;
  metrics: Record<string, number | null>;
}

export interface CompareAnalyticsResponse {
  dimension: CompareDimension;
  period: string;
  isProvisionalDevFixture: boolean;
  sourceLabel: string;
  metricsCatalog: CompareMetricDefinition[];
  rows: CompareEntityRow[];
}

export interface TrendPoint {
  label: string;
  value: number | null;
  target?: number | null;
}

export interface TrendSeriesResponse {
  period: string;
  unit: '%' | 'count';
  metricLabel: string;
  targetLabel?: string;
  isProvisionalDevFixture: boolean;
  sourceLabel: string;
  points: TrendPoint[];
}

export interface TimelineEvent {
  id: string;
  taskId: string;
  action: string;
  actor: TaskActor;
  timestampUtc: string;
  details?: string;
}

export interface TaskComment {
  id: string;
  taskId: string;
  author: TaskActor;
  content: string;
  createdAtUtc: string;
}

export interface TaskAttachment {
  id: string;
  taskId: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  scanStatus: 'PendingScan' | 'Ready' | 'Rejected';
  downloadUrl?: string;
  uploadedAtUtc: string;
}

export interface DivisionItem {
  id: string;
  organisationId?: string;
  name: string;
  nameLocal?: string | null;
  code: string;
  peopleCount: number;
  teamsCount: number | null;
  projectsCount: number | null;
  taskKpis: TaskKpis;
  attendanceKpis: AttendanceKpis | null;
  leader: TaskActor;
  isActive?: boolean;
}

export interface TeamItem {
  id: string;
  organisationId?: string;
  name: string;
  divisionId: string;
  divisionName: string;
  lead: TaskActor;
  memberCount: number;
  openTasksCount: number;
  isActive?: boolean;
}

export interface ProjectItem {
  id: string;
  organisationId?: string;
  name: string;
  divisionId: string;
  divisionName: string;
  manager: TaskActor;
  memberCount?: number | null;
  completionPercentage: number;
  isActive?: boolean;
}

export interface EmployeeItem {
  id: string;
  organisationId?: string;
  employeeCode: string;
  name: string;
  designation: string;
  divisionId: string;
  divisionName: string;
  divisionIds?: string[];
  teamId?: string;
  teamName?: string;
  teamIds?: string[];
  projectIds?: string[];
  todayAttendance?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off' | 'Unknown';
  openTasksCount: number;
  closedTasksCount: number;
  phone?: string;
  email?: string;
}

export interface EligibleReviewerItem {
  employeeId: string;
  name: string;
  designation: string;
  divisionId: string;
  divisionName: string;
  teamId?: string;
  eligibleStages: WorkflowStageCode[];
}

export interface AttendanceRecord {
  id: string;
  organisationId?: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  teamName: string;
  divisionName: string;
  businessDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  status: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
}

export interface ProblemDetails {
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
}

export type RecurrenceFrequency = 'Once' | 'Daily' | 'Weekly' | 'Monthly' | 'Weekdays';

export interface RecurrenceSchedule {
  frequency: RecurrenceFrequency;
  interval?: number;
  daysOfWeek?: number[]; // 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat, 0=Sun
  startTime: string; // "HH:mm" in IST
  endDateUtc?: string;
}

export interface RecurringTaskCreateRequest {
  title: string;
  description: string;
  priority: TaskPriority;
  recipients: Array<{
    employeeId: string;
    divisionId?: string;
    teamId?: string;
    projectId?: string;
  }>;
  schedule: RecurrenceSchedule;
  estimatedDurationMinutes?: number;
  workflowTemplateCode?: WorkflowTemplateCode;
  designatedReviewers?: Partial<Record<WorkflowStageCode, string>>;
  checklistItems?: string[];
  attachmentIds?: string[];
}

export type NotificationType =
  | 'TaskAssigned'
  | 'ReviewRequired'
  | 'QARequired'
  | 'TaskReopened'
  | 'TaskDueSoon'
  | 'CommentAdded';

export interface NotificationItem {
  id: string;
  organisationId?: string;
  recipientEmployeeId?: string;
  type: NotificationType;
  title: string;
  body: string;
  entityType: 'Task' | 'Attendance' | 'Division';
  entityId: string;
  createdAtUtc: string;
  isRead: boolean;
  actionable?: boolean;
  allowedActions?: TaskActionCode[];
}

export interface PerformerCategoryItem {
  id: string;
  categoryLabel: string;
  employeeId: string;
  employeeName: string;
  designation: string;
  divisionId?: string;
  divisionName?: string;
  metricLabel: string;
  isProvisional: true;
}

export interface ExecutiveWorkforceSummaryDto {
  totalProjects: number | null;
  totalStaff: number | null;
  requiredStaff: number | null;
  extraEmployees: number | null;
  unutilisedStaff: number | null;
}

export interface DepartmentSummaryDto {
  id: string;
  code: string;
  name: string;
  nameLocal?: string | null;
  divisionId?: string | null;
  leadName?: string | null;
  activeProjects: number | null;
  staffCount: number | null;
  openTasks: number | null;
  overdueTasks: number | null;
  completionPercentage: number | null;
  statusLabel?: 'On track' | 'Watch' | 'Needs attention' | null;
}

export interface SurveyQcSummaryDto {
  numberingCount: number | null;
  surveyCount: number | null;
  assistedCount: number | null;
  unassistedCount: number | null;
  plotsCount: number | null;
  housesCount: number | null;
  qcCompletedCount: number | null;
  majorMistakesCount: number | null;
  minorMistakesCount: number | null;
}

export interface DashboardResponse {
  period: 'today' | 'week' | 'month' | 'custom';
  asOfUtc: string;
  taskSummary: TaskKpis;
  attendanceSummary: AttendanceKpis | null;
  dailySummary: DailySummary;
  divisions: DivisionItem[];
  departments?: DepartmentSummaryDto[];
  teams: TeamItem[] | null;
  projects: ProjectItem[] | null;
  people: EmployeeItem[] | null;
  needsAttention: TaskItem[] | null;
  performerCategories?: PerformerCategoryItem[];
  workforceSummary?: ExecutiveWorkforceSummaryDto;
  surveyQcSummary?: SurveyQcSummaryDto;
}

export interface DivisionOverviewResponse {
  resource: DivisionItem;
  period: 'today' | 'week' | 'month' | 'custom';
  asOfUtc: string;
  taskSummary: TaskKpis | null;
  attendanceSummary: AttendanceKpis | null;
  isTasksRestricted?: boolean;
  isAttendanceRestricted?: boolean;
  leaders: EmployeeItem[];
  people: EmployeeItem[];
  teams: TeamItem[];
  projects: ProjectItem[];
  tasks: TaskItem[];
}

export interface SignalREvent {
  eventName: 'TaskCreated' | 'TaskUpdated' | 'AttendanceRecorded' | 'NotificationReceived';
  workspaceId: string;
  entityId: string;
  payload?: any;
}

export interface WorkingCalendarConfig {
  organisationId: string;
  divisionId?: string;
  /** 0 = Sunday .. 6 = Saturday */
  workingDays: number[];
  /** ISO date strings (YYYY-MM-DD) treated as holidays */
  holidays: string[];
  holidayConflictPolicy: 'shift_forward' | 'shift_backward' | 'skip';
  isProvisionalPolicy?: boolean;
}

export interface PrioritySuggestionRuleConfig {
  urgentMaxDays: number;
  highMaxDays: number;
  normalMaxDays: number;
  isConfigurable: boolean;
}

export interface TaskChangeRequest {
  id: string;
  taskId: string;
  organisationId: string;
  requestType: 'hold' | 'extension';
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedByEmployeeId: string;
  requestedAtUtc: string;
  requestedDueAtUtc?: string;
  reason: string;
  decidedByEmployeeId?: string;
  decidedAtUtc?: string;
  decisionNote?: string;
  rowVersion: string;
}

export interface AssignmentBatchSummary {
  assignmentBatchId: string;
  totalTasks: number;
  openCount: number;
  inProgressCount: number;
  holdCount: number;
  completedCount: number;
  overdueCount: number;
  averageProgressPercent: number;
  tasks: TaskItem[];
}
