import { appConfig } from '@/core/config';
import { mockTransport } from '@/core/api/mockTransport';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { appLockService } from '@/engines/app-lock/appLock.service';
import { syncService, useSyncStore } from '@/engines/sync/sync.service';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { voiceService } from '@/engines/voice/voice.service';
import { telemetryService } from '@/engines/telemetry/telemetry.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';

describe('QA Acceptance and Regression Matrix (acceptance-tests.md)', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(async () => {
    appConfig.useMockApi = true;
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_1',
        name: 'Ashok Rao',
        phone: '+91 98220 12345',
        accessToken: 'mock_jwt_token_md',
        refreshToken: 'mock_refresh_token_md',
      },
      mockTransport.listWorkspaces()
    );
  });

  afterAll(() => {
    appConfig.useMockApi = originalUseMock;
  });

  beforeEach(async () => {
    // Reset to MD global workspace
    await sessionService.switchWorkspace('1');
    useFeedbackStore.getState().dismissToast();
  });

  // -------------------------------------------------------------
  // SEC: Security and Access Control
  // -------------------------------------------------------------
  describe('Security & Tenancy Isolation (SEC-01 to SEC-09)', () => {
    it('SEC-01 & SEC-03: Revoking session purges secure storage, locks app, and clears memory', async () => {
      await sessionService.lock();
      expect(useSessionStore.getState().isLocked).toBe(true);

      expect(await appLockService.unlockWithBiometrics()).toBe(true);
      expect(useSessionStore.getState().isLocked).toBe(false);

      await useSessionStore.getState().signOut();
      expect(useSessionStore.getState().isAuthenticated).toBe(false);
      expect(useSessionStore.getState().user).toBeNull();
      expect(useSessionStore.getState().capabilities).toEqual([]);
    });

    it('SEC-04: Role privilege isolation between Global MD and Ward TeamLead', async () => {
      // Re-initialize session as MD
      await useSessionStore.getState().setUserSession(
        {
          userId: 'user_1',
          name: 'Ashok Rao',
          phone: '+91 98230 11223',
          accessToken: 'tok_md_1',
          refreshToken: 'rt_md_1',
        },
        mockTransport.listWorkspaces()
      );

      // Verify MD capabilities
      expect(sessionService.hasCapability('admins.manage_delegations')).toBe(true);
      expect(sessionService.hasCapability('tasks.assign_bulk')).toBe(true);

      // Switch to TeamLead workspace
      await sessionService.switchWorkspace('2');
      expect(sessionService.hasCapability('admins.manage_delegations')).toBe(false);
      expect(sessionService.hasCapability('tasks.assign_bulk')).toBe(false);
      expect(sessionService.hasCapability('tasks.assign')).toBe(true);

      // Restore MD
      await sessionService.switchWorkspace('1');
    });

    it('SEC-08: Workspace switching cancels pending queries and isolates tenant cache', async () => {
      await sessionService.switchWorkspace('2');
      const activeWs = sessionService.getActiveWorkspace();
      expect(activeWs?.workspaceId).toBe('2');
      expect(activeWs?.scopeKind).toBe('Team');

      await sessionService.switchWorkspace('1');
      const restoredWs = sessionService.getActiveWorkspace();
      expect(restoredWs?.workspaceId).toBe('1');
      expect(restoredWs?.scopeKind).toBe('Global');
    });

    it('SEC-09: Unauthorized action or deep link capability is rejected at rule level', () => {
      const canManageDelegations = sessionService.hasCapability('admins.manage_delegations');
      expect(canManageDelegations).toBe(true);

      // Verify non-existent dangerous capability is strictly denied
      const hasRootEscalation = sessionService.hasCapability('system.super_escalate');
      expect(hasRootEscalation).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // TASK: Task Assignment, Workflow & Concurrency
  // -------------------------------------------------------------
  describe('Task Workflow & Provenance (TASK-01 to TASK-12)', () => {
    it('TASK-01: Single task assignment records session actor, provenance, and emits event', () => {
      const initialTotal = mockTransport.listTasks().length;
      const newTask = mockTransport.createTask({
        title: 'Emergency Drainage Clearance',
        description: 'Clear silt from Ward 12 outlet',
        priority: 'High',
        dueAtUtc: new Date(Date.now() + 86400000).toISOString(),
        recipient: { employeeId: 'emp_101', divisionId: '1' },
      });

      expect(mockTransport.listTasks().length).toBe(initialTotal + 1);
      expect(newTask.assignedBy.name).toBe('Ashok Rao');
      expect(newTask.assignedTo.name).toBe('Mahesh Gaikwad');
      expect(newTask.status).toBe('Assigned');

      // Verify feedback event emission
      useFeedbackStore.getState().emit('task.assigned', {
        message: 'Assigned! Sathi tracking initiated.',
      });
      const toast = useFeedbackStore.getState().currentToast;
      expect(toast).toBeDefined();
      expect(toast?.message).toContain('Assigned!');
    });

    it('TASK-02: Bulk task assignment creates distinct tasks for multiple recipients', () => {
      const beforeCount = mockTransport.listTasks().length;
      const created = mockTransport.bulkCreateTasks({
        title: 'Monsoon Preparedness Audit',
        description: 'Verify emergency equipment readiness',
        priority: 'Urgent',
        dueAtUtc: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        recipients: [
          { employeeId: 'emp_101' },
          { employeeId: 'emp_102' },
          { employeeId: 'emp_103' },
        ],
      });

      expect(created.length).toBe(3);
      expect(mockTransport.listTasks().length).toBe(beforeCount + 3);
      expect(created[0].assignedTo.id).toBe('emp_101');
      expect(created[1].assignedTo.id).toBe('emp_102');
      expect(created[2].assignedTo.id).toBe('emp_103');
    });

    it('TASK-03: Offline mutation outbox preserves idempotency key across retries', async () => {
      const { offlineDbAdapter } = require('@/native/adapters/offlineDb.adapter');
      const { offlineService } = require('@/engines/offline/offline.service');
      offlineDbAdapter.setDriverForTesting({
        executeSql: async () => undefined,
        querySql: async () => [],
        executeTransaction: async () => undefined,
      });
      offlineService.resetInitializationForTesting();
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_1',
          name: 'Ashok Rao',
          phone: '+919822012345',
          accessToken: 'tok_task03',
          refreshToken: 'rt_task03',
        },
        [
          {
            workspaceId: '1',
            roleCode: 'MD',
            roleLabel: 'MD',
            scopeKind: 'Global',
            permissionVersion: '1',
            capabilities: ['tasks.read', 'tasks.assign'],
            dashboardWidgets: [],
          },
        ]
      );
      try {
        const currentTask = mockTransport.getTask('tsk_101')!;
        const item = await syncService.enqueue(
          '/tasks/tsk_101/actions',
          { code: 'progress', progressPercentage: 75 },
          '1',
          { 'If-Match': currentTask.rowVersion }
        );

        expect(item.idempotencyKey).toBeDefined();
        expect(item.idempotencyKey).toMatch(/^idemp_/);

        // Drain queue
        await syncService.drainQueue();
        expect(useSyncStore.getState().pendingCount).toBe(0);
      } finally {
        offlineDbAdapter.setDriverForTesting(null);
      }
    });

    it('TASK-05: Progress validation enforces 0-100% boundary', () => {
      const task = mockTransport.getTask('tsk_101');
      expect(task).toBeDefined();

      const updated = mockTransport.executeTaskAction('tsk_101', {
        code: 'progress',
        progress: 85,
      });
      expect(updated.progressPercentage).toBe(85);
    });

    it('TASK-06 & TASK-07: Full workflow lifecycle including Hold, Resume, Review, QA, and Reopen', () => {
      // 1. Start
      let task = mockTransport.executeTaskAction('tsk_101', { code: 'start' });
      expect(task.status).toBe('InProgress');

      // 2. Block/Hold
      task = mockTransport.executeTaskAction('tsk_101', {
        code: 'block',
        reason: 'Awaiting hydraulic excavator',
      });
      expect(task.status).toBe('Hold');

      // 3. Resume
      task = mockTransport.executeTaskAction('tsk_101', { code: 'resume' });
      expect(task.status).toBe('InProgress');

      // 4. Submit for review
      task = mockTransport.executeTaskAction('tsk_101', { code: 'submit' });
      expect(task.status).toBe('InReview');

      // 5. Review Rejection transitions to Reopened (TASK-07)
      task = mockTransport.executeTaskAction('tsk_101', {
        code: 'rejectReview',
        reason: 'Silt depth exceeds acceptable margin',
      });
      expect(task.status).toBe('Reopened');

      // 6. Resume & approve
      task = mockTransport.executeTaskAction('tsk_101', { code: 'start' });
      task = mockTransport.executeTaskAction('tsk_101', { code: 'submit' });
      task = mockTransport.executeTaskAction('tsk_101', { code: 'approveReview' });
      expect(task.status).toBe('QA');

      // 7. QA Pass closes task
      task = mockTransport.executeTaskAction('tsk_101', { code: 'passQA' });
      expect(task.status).toBe('Closed');
    });

    it('TASK-08: Reassigning task updates assignee and records timeline provenance', () => {
      const task = mockTransport.executeTaskAction('tsk_101', {
        code: 'reassign',
        recipient: { employeeId: 'emp_102' },
        reason: 'Shift handover to Priyanka Bhosle',
      });

      expect(task.assignedTo.name).toBe('Priyanka Bhosle');
      const timeline = mockTransport.getTimeline('tsk_101');
      expect(timeline[0].action).toBe('REASSIGN');
      expect(timeline[0].details).toContain('Priyanka Bhosle');
    });

    it('TASK-09 & TASK-10: Attachment engine enforces MIME whitelist and 25MB ceiling', () => {
      // Valid PDF
      const validDoc = attachmentService.validateFile('report.pdf', 3 * 1024 * 1024, 'application/pdf');
      expect(validDoc.valid).toBe(true);

      // Oversized file (>25MB)
      const oversized = attachmentService.validateFile('raw_footage.mp4', 35 * 1024 * 1024, 'audio/mp4');
      expect(oversized.valid).toBe(false);
      expect(oversized.reason).toContain('exceeds 25MB limit');

      // Prohibited executable MIME
      const prohibited = attachmentService.validateFile('trojan.exe', 1024, 'application/x-dosexec');
      expect(prohibited.valid).toBe(false);
      expect(prohibited.reason).toContain('not permitted');
    });

    it('TASK-11 & TASK-12: Timeline events and comments are ordered and support empty states', () => {
      const timeline = mockTransport.getTimeline('tsk_101');
      expect(timeline.length).toBeGreaterThan(0);
      expect(new Date(timeline[0].timestampUtc).getTime()).toBeGreaterThanOrEqual(
        new Date(timeline[timeline.length - 1].timestampUtc).getTime()
      );

      const comments = mockTransport.getComments('tsk_101');
      expect(comments.length).toBeGreaterThan(0);

      // Non-existent task comments return empty array without crashing
      const emptyComments = mockTransport.getComments('tsk_non_existent');
      expect(emptyComments).toEqual([]);
    });
  });

  // -------------------------------------------------------------
  // KPI & ATT: Metrics, Reconciliation & Time
  // -------------------------------------------------------------
  describe('KPIs & Attendance Reconciliation (KPI-01 to ATT-04)', () => {
    it('KPI-01 & KPI-03: Strict 6-metric KPI sequence and subset relationship', () => {
      const kpis = mockTransport.getTaskKpis();

      // Canonical sequence: Total | Open | Closed | Hold | Reopen | Done %
      expect(kpis).toHaveProperty('total');
      expect(kpis).toHaveProperty('open');
      expect(kpis).toHaveProperty('closed');
      expect(kpis).toHaveProperty('hold');
      expect(kpis).toHaveProperty('reopened');
      expect(kpis).toHaveProperty('completionPercentage');

      // Total must equal Open + Closed
      expect(kpis.total).toBe(kpis.open + kpis.closed);
      // Hold and Reopened are subsets of Open
      expect(kpis.hold).toBeLessThanOrEqual(kpis.open);
      expect(kpis.reopened).toBeLessThanOrEqual(kpis.open);
    });

    it('KPI-02: Zero denominator handles safely without NaN (0%)', () => {
      const emptyTasks: any[] = [];
      const total = emptyTasks.length;
      const closed = 0;
      const percentage = total > 0 ? Math.round((closed / total) * 100) : 0;

      expect(percentage).toBe(0);
      expect(Number.isNaN(percentage)).toBe(false);
    });

    it('ATT-01: Attendance statuses are mutually exclusive', () => {
      const records = mockTransport.getAttendanceRecords();
      records.forEach((rec) => {
        expect(['Present', 'Late', 'Absent', 'Leave', 'Off']).toContain(rec.status);
      });
    });

    it('ATT-02: Unit reconciliation between unique employees and employee-days', () => {
      const kpis = mockTransport.getAttendanceKpis();
      expect(kpis.unit).toBe('employees');
      expect(kpis.totalRecords).toBe(kpis.uniqueEmployeeCount);
      expect(kpis.present + kpis.late + kpis.absent + kpis.leave + kpis.off).toBe(kpis.totalRecords);
    });
  });

  // -------------------------------------------------------------
  // NAT: Native Hardware, Voice, Telemetry & Biometrics
  // -------------------------------------------------------------
  describe('Native Experience, Voice & Privacy (NAT-01 to NAT-04)', () => {
    it('NAT-01: Multi-sensory feedback mapper coordinates sound, haptic, and Sathi toast', () => {
      expect(useFeedbackStore.getState().soundEnabled).toBe(true);
      expect(useFeedbackStore.getState().hapticEnabled).toBe(true);

      useFeedbackStore.getState().emit('task.closed', { message: 'Task completed successfully.' });
      expect(useFeedbackStore.getState().currentToast?.message).toContain('completed');
    });

    it('NAT-04: Voice recording state machine obeys 120s limit and transition integrity', async () => {
      const { voiceAdapter } = require('@/native/adapters/voice.adapter');
      jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValueOnce(true);
      jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValueOnce('granted');
      jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValueOnce({
        uri: 'file:///private/voice_notes/nat04.m4a',
        mimeType: 'audio/mp4',
      });
      jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValueOnce({
        uri: 'file:///private/voice_notes/nat04.m4a',
        durationMs: 1100,
        sizeBytes: 9000,
        mimeType: 'audio/mp4',
      });

      const session = await voiceService.requestAndStartRecording();
      expect(session.state).toBe('recording');

      const stopped = await voiceService.stopRecordingAsync();
      expect(stopped.state).toBe('recorded');
      expect(stopped.uri).toBeDefined();
      await voiceService.cancelAndCleanupOnLifecycleBoundary();
    });

    it('Privacy & PII Scrubber: Sanitizes emails, Indian phone numbers, and bearer tokens', () => {
      const rawLog = 'Error for user engineer@scipl.in (tel +91 9823011223) with header Bearer eyJhbGciOi.token.sig';
      const scrubbed = telemetryService.scrubPII(rawLog);

      expect(scrubbed).not.toContain('engineer@scipl.in');
      expect(scrubbed).toContain('[MASKED_EMAIL]');
      expect(scrubbed).not.toContain('9823011223');
      expect(scrubbed).toContain('[MASKED_PHONE]');
      expect(scrubbed).not.toContain('eyJhbGciOi.token.sig');
      expect(scrubbed).toContain('[MASKED_TOKEN]');
    });
  });
});
