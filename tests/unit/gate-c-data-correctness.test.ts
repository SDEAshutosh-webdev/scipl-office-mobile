import { apiClient } from '@/core/api/client';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { attachmentService } from '@/engines/attachments/attachment.service';
import {
  DevSimulatedAttachmentUploadProvider,
  MultipartAttachmentUploadProvider,
} from '@/engines/attachments/attachmentUpload.provider';
import { queryKeys } from '@/core/query/keys';

const MD_CTX: MockAuthContext = {
  userId: 'acc-md-01',
  accountId: 'acc-md-01',
  employeeId: 'emp-md-01',
  displayName: 'Rajesh Sharma (MD)',
  organisationId: 'org-scipl',
  roleAssignments: [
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
        'tasks.review',
        'tasks.qa',
        'tasks.approve',
        'tasks.close',
        'divisions.view',
        'employees.view',
        'attendance.view',
        'analytics.compare',
        'analytics.trends',
      ],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1', '2', '3', '4'],
    teamIds: ['t_1', 't_2', 't_3', 't_4'],
    projectIds: ['p_1', 'p_2'],
  },
};

const OTHER_ACCOUNT_CTX: MockAuthContext = {
  userId: 'acc-other-01',
  accountId: 'acc-other-01',
  employeeId: 'emp_104',
  displayName: 'Ganesh More',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-emp-104',
      roleCode: 'EMPLOYEE',
      roleName: 'Employee',
      scopeType: 'self',
      scopeId: 'emp_104',
      capabilities: ['tasks.view', 'tasks.read.self', 'tasks.execute', 'tasks.attach'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: [],
  },
};

const DIV1_SCOPED_CTX: MockAuthContext = {
  userId: 'acc-div1',
  accountId: 'acc-div1',
  employeeId: 'emp_10',
  displayName: 'Division 1 Lead',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-div1',
      roleCode: 'DIVISION_MANAGER',
      roleName: 'Division Manager',
      scopeType: 'division',
      scopeId: '1',
      capabilities: ['divisions.view', 'tasks.view', 'attendance.view', 'analytics.trends', 'analytics.compare'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1'],
    teamIds: ['t_1'],
    projectIds: ['p_2'],
  },
};

const COMPARE_ONLY_NO_ATTENDANCE_CTX: MockAuthContext = {
  userId: 'acc-compare-only',
  accountId: 'acc-compare-only',
  employeeId: 'emp_2',
  displayName: 'Compare Analyst',
  organisationId: 'org-scipl',
  roleAssignments: [
    {
      roleId: 'role-compare',
      roleCode: 'ANALYST',
      roleName: 'Analyst',
      scopeType: 'organisation',
      scopeId: 'org-scipl',
      capabilities: ['divisions.view', 'tasks.view', 'analytics.compare'],
    },
  ],
  memberships: {
    organisationId: 'org-scipl',
    divisionIds: ['1', '2'],
    teamIds: [],
    projectIds: [],
  },
};

describe('Gate C — Data Correctness, Ownership & Analytics Acceptance', () => {
  beforeEach(() => {
    apiClient.setAuthContext(MD_CTX);
  });

  it('A1: Enforces attachment uploader ownership, rejects cross-account/metadata-only, and isolates dev upload provider', async () => {
    expect(() =>
      mockTransport.uploadAttachment(
        { name: 'no_uri.pdf', sizeBytes: 1024, mimeType: 'application/pdf' },
        MD_CTX
      )
    ).toThrow(/local file reference/i);

    const uploaded = mockTransport.uploadAttachment(
      {
        name: 'owned_doc.pdf',
        sizeBytes: 2048,
        mimeType: 'application/pdf',
        localUri: 'file:///private/owned_doc.pdf',
      },
      MD_CTX
    );

    const task = mockTransport.createTask(
      {
        title: 'Task for attachment ownership',
        description: 'Testing cross-account attachment rejection',
        priority: 'Normal',
        dueAtUtc: '2026-12-20T10:00:00Z',
        workflowTemplateCode: 'general',
        recipient: { employeeId: 'emp_104', divisionId: '1', teamId: 't_1' },
      },
      MD_CTX
    );

    // Cross-account association by emp_104 (not uploader and not shared) must fail 403
    expect(() =>
      mockTransport.executeTaskAction(
        task.id,
        { code: 'attach', attachmentId: uploaded.id },
        { ifMatch: task.rowVersion },
        OTHER_ACCOUNT_CTX
      )
    ).toThrow(/owned by another account/i);

    const devProvider = new DevSimulatedAttachmentUploadProvider();
    const realProvider = new MultipartAttachmentUploadProvider();
    expect(devProvider.isSimulatedDevProvider).toBe(true);
    expect(realProvider.isSimulatedDevProvider).toBe(false);
    expect(() => attachmentService.getSubmittableServerAttachmentIds([{ name: 'x.pdf' }])).toThrow();
  });

  it('A2: Rejects wrong-stage reviewers, ineligible capability reviewers, and verifies getEligibleReviewers', () => {
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Wrong stage reviewer',
          description: 'qa stage does not exist on general@v1',
          priority: 'Normal',
          dueAtUtc: '2026-12-20T10:00:00Z',
          workflowTemplateCode: 'general',
          designatedReviewers: { qa: 'emp_102' },
          recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
        },
        MD_CTX
      )
    ).toThrow(/does not belong to workflow template/i);

    // emp_104 lacks tasks.review / tasks.approve capability
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Ineligible reviewer capability',
          description: 'emp_104 has no review capability',
          priority: 'Normal',
          dueAtUtc: '2026-12-20T10:00:00Z',
          workflowTemplateCode: 'office',
          designatedReviewers: { approval: 'emp_104' },
          recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1' },
        },
        MD_CTX
      )
    ).toThrow(/lacks required capability or scope/i);

    const eligible = mockTransport.getEligibleReviewers(
      { workflowTemplateCode: 'qa', stageCode: 'review', excludeEmployeeId: 'emp_101' },
      MD_CTX
    );
    expect(eligible.some((r) => r.employeeId === 'emp_102')).toBe(true);
    expect(eligible.some((r) => r.employeeId === 'emp_104')).toBe(false);
  });

  it('A3: Rejects cross-division team/project assignment and keeps identically named teams separate by ID', () => {
    // p_1 belongs to division '2', not division '1'
    expect(() =>
      mockTransport.createTask(
        {
          title: 'Cross division project',
          description: 'Invalid project relationship',
          priority: 'Normal',
          dueAtUtc: '2026-12-20T10:00:00Z',
          workflowTemplateCode: 'general',
          recipient: { employeeId: 'emp_101', divisionId: '1', teamId: 't_1', projectId: 'p_1' },
        },
        MD_CTX
      )
    ).toThrow(/does not belong to division/i);

    // Two teams with identical names in different divisions remain separate by teamId
    const t1Tasks = mockTransport.listTasks({ teamId: 't_1' }, MD_CTX);
    const t4Tasks = mockTransport.listTasks({ teamId: 't_4' }, MD_CTX);
    expect(t1Tasks.length).toBeGreaterThan(0);
    expect(t4Tasks.every((t) => t.teamId === 't_4')).toBe(true);
  });

  it('A5: Restricted summaries return null instead of zero', () => {
    const overview = mockTransport.getDivisionOverview('1', 'today', {
      ...DIV1_SCOPED_CTX,
      userId: 'acc-div-only',
      accountId: 'acc-div-only',
      employeeId: 'emp_div_only_synthetic',
      roleAssignments: [
        {
          roleId: 'role-div-only',
          roleCode: 'VIEWER',
          roleName: 'Division Viewer',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['divisions.view'],
        },
      ],
    });
    expect(overview.taskSummary).toBeNull();
    expect(overview.attendanceSummary).toBeNull();
    expect(overview.isTasksRestricted).toBe(true);
    expect(overview.isAttendanceRestricted).toBe(true);
  });

  it('B1: Scoped attendance summary & list consistency, date periods, timezone, and invalid filter rejection', () => {
    const todayKpis = mockTransport.getAttendanceKpis({ period: 'today', divisionId: '1' }, DIV1_SCOPED_CTX);
    const todayList = mockTransport.getAttendanceRecords({ period: 'today', divisionId: '1' }, DIV1_SCOPED_CTX);
    expect(todayKpis.totalRecords).toBe(todayList.length);
    expect(todayList.every((r) => r.divisionId === '1')).toBe(true);

    const monthList = mockTransport.getAttendanceRecords({ period: 'month', divisionId: '1' }, DIV1_SCOPED_CTX);
    expect(monthList.length).toBeGreaterThanOrEqual(todayList.length);

    expect(() =>
      mockTransport.getAttendanceRecords({ divisionId: 'non-existent-div' }, MD_CTX)
    ).toThrow(/Unknown divisionId/i);

    expect(() =>
      mockTransport.getAttendanceRecords({ divisionId: '2' }, DIV1_SCOPED_CTX)
    ).toThrow(/outside your authorised scope/i);
  });

  it('B2 & B3: Scoped analytics access, metric-level null, and permission-generation query keys', () => {
    const compare = mockTransport.getCompareAnalytics(
      { dimension: 'division', period: 'month' },
      COMPARE_ONLY_NO_ATTENDANCE_CTX
    );
    expect(compare.rows.every((r) => r.metrics.attendancePct === null)).toBe(true);

    // Scoped manager cannot fetch org-wide trends without divisionId
    expect(() =>
      mockTransport.getTrendAnalytics({ period: 'week' }, DIV1_SCOPED_CTX)
    ).toThrow(/requires organisation-scoped analytics permission/i);

    const divTrends = mockTransport.getTrendAnalytics({ period: 'week', divisionId: '1' }, DIV1_SCOPED_CTX);
    expect(divTrends.isProvisionalDevFixture).toBe(true);
    expect(divTrends.points.length).toBeGreaterThan(0);

    const k1 = queryKeys.attendanceSummary('org-scipl', 'today', {}, 'acc-1', 1);
    const k2 = queryKeys.attendanceSummary('org-scipl', 'today', {}, 'acc-1', 2);
    expect(k1).not.toEqual(k2);
  });
});
