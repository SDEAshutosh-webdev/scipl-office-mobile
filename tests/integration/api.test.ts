import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { TaskItem, TaskCreateRequest } from '@/contracts/models';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('API Client & Mock Transport Integration', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
  });

  afterAll(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = originalUseMock;
  });
  test('GET /dashboard/home returns complete executive summary', async () => {
    const data = await apiClient.get<any>('/dashboard/home');

    expect(data).toBeDefined();
    expect(data.taskSummary).toBeDefined();
    expect(data.taskSummary.total).toBeGreaterThan(0);
    expect(data.taskSummary.open + data.taskSummary.closed).toBe(data.taskSummary.total);
    expect(data.dailySummary).toBeDefined();
    expect(data.attendanceSummary).toBeDefined();
    expect(data.divisions.length).toBeGreaterThan(0);
  });

  test('POST /tasks creates a new task and returns TaskItem', async () => {
    const req: TaskCreateRequest = {
      title: 'Inspect pipeline joint at Shivaji Nagar',
      description: 'Check pressure valve and photograph seal',
      priority: 'High',
      dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      recipient: {
        employeeId: 'emp_101',
      },
    };

    const task = await apiClient.post<TaskItem>('/tasks', req);

    expect(task.id).toMatch(/^tsk_/);
    expect(task.title).toBe(req.title);
    expect(task.status).toBe('Assigned');
    expect(task.priority).toBe('High');
    expect(task.assignedTo.name).toBe('Mahesh Gaikwad');
    expect(task.allowedActions).toContain('start');
  });

  test('POST /tasks/{id}/actions progresses workflow states', async () => {
    // 1. Create a fresh task
    const task = await apiClient.post<TaskItem>('/tasks', {
      title: 'Workflow state machine verification',
      description: 'Verify sequential state progression',
      priority: 'Normal',
      dueAtUtc: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      recipient: { employeeId: 'emp_102' },
    });

    expect(task.status).toBe('Assigned');

    // 2. Start -> InProgress
    const inProgressTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'start' },
      { headers: { 'If-Match': task.rowVersion } }
    );
    expect(inProgressTask.status).toBe('InProgress');
    expect(inProgressTask.allowedActions).toContain('block');
    expect(inProgressTask.allowedActions).toContain('submit');

    // 3. Block -> Hold
    const holdTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'block', reason: 'Waiting for material approval' },
      { headers: { 'If-Match': inProgressTask.rowVersion } }
    );
    expect(holdTask.status).toBe('Hold');
    expect(holdTask.allowedActions).toContain('resume');

    // 4. Resume -> InProgress
    const resumedTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'resume' },
      { headers: { 'If-Match': holdTask.rowVersion } }
    );
    expect(resumedTask.status).toBe('InProgress');

    // 5. Submit -> InReview
    const inReviewTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'submit' },
      { headers: { 'If-Match': resumedTask.rowVersion } }
    );
    expect(inReviewTask.status).toBe('InReview');

    // 6. ApproveReview -> QA
    const qaTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'approveReview' },
      { headers: { 'If-Match': inReviewTask.rowVersion } }
    );
    expect(qaTask.status).toBe('QA');

    // 7. PassQA -> Closed
    const closedTask = await apiClient.post<TaskItem>(
      `/tasks/${task.id}/actions`,
      { code: 'passQA' },
      { headers: { 'If-Match': qaTask.rowVersion } }
    );
    expect(closedTask.status).toBe('Closed');
    expect(closedTask.allowedActions).toContain('reopen');
  });

  test('POST /tasks/{id}/comments posts comment and updates count', async () => {
    const task = await apiClient.post<TaskItem>('/tasks', {
      title: 'Comment test task',
      description: 'Verifying comment functionality',
      priority: 'Low',
      dueAtUtc: new Date().toISOString(),
      recipient: { employeeId: 'emp_101' },
    });

    const comment = await apiClient.post<any>(`/tasks/${task.id}/comments`, {
      content: 'Site inspection completed successfully.',
    });

    expect(comment.id).toMatch(/^c_/);
    expect(comment.content).toBe('Site inspection completed successfully.');

    const commentsPage = await apiClient.get<{ items: any[]; nextCursor: string | null }>(
      `/tasks/${task.id}/comments`
    );
    expect(commentsPage.items.length).toBe(1);
    expect(commentsPage.items[0].content).toBe('Site inspection completed successfully.');
  });
});
