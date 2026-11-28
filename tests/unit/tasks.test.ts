import { mockTransport } from '@/core/api/mockTransport';

describe('Tasks Engine & Workflow State Machine (TASK-01 to TASK-04, REC-01)', () => {
  it('creates single task with correct attribution and initial timeline', () => {
    const task = mockTransport.createTask({
      title: 'Inspect Nala Drainage Canal',
      description: 'Check silt accumulation near culvert #4',
      priority: 'Urgent',
      dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      estimatedDurationMinutes: 120,
      recipient: { employeeId: 'emp_101' },
    });

    expect(task.id).toBeDefined();
    expect(task.title).toBe('Inspect Nala Drainage Canal');
    expect(task.assignedBy.designation).toBe('Managing Director');
    expect(task.assignedTo.id).toBe('emp_101');
    expect(task.status).toBe('Assigned');

    const timeline = mockTransport.getTimeline(task.id);
    expect(timeline.length).toBeGreaterThanOrEqual(1);
    expect(timeline[0].action).toBe('Assigned');
  });

  it('atomically creates bulk tasks across multiple recipients', () => {
    const bulkTasks = mockTransport.bulkCreateTasks({
      title: 'Monsoon Preparedness Audit',
      description: 'Submit ward inspection report by Friday',
      priority: 'High',
      dueAtUtc: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      recipients: [
        { employeeId: 'emp_101' },
        { employeeId: 'emp_102' },
        { employeeId: 'emp_103' },
      ],
    });

    expect(bulkTasks.length).toBe(3);
    expect(bulkTasks[0].assignedTo.id).toBe('emp_101');
    expect(bulkTasks[1].assignedTo.id).toBe('emp_102');
    expect(bulkTasks[2].assignedTo.id).toBe('emp_103');
  });

  it('schedules recurring task with cadence and generates first occurrence', () => {
    const recurring = mockTransport.createRecurringTasks({
      title: 'Daily Machinery Fuel Log',
      description: 'Verify diesel consumption log for heavy excavators',
      priority: 'Normal',
      schedule: {
        frequency: 'Daily',
        interval: 1,
        startTime: '08:30 AM',
      },
      recipients: [{ employeeId: 'emp_101' }, { employeeId: 'emp_102' }],
    });

    expect(recurring.scheduleId).toBeDefined();
    expect(recurring.occurrencesGenerated).toBe(2);
    expect(recurring.tasks[0].title).toContain('[Daily]');
  });

  it('executes end-to-end task workflow lifecycle with review and QA', () => {
    const task = mockTransport.createTask({
      title: 'Pothole Repair Work order #88',
      description: 'Hot-mix asphalt filling on Link Road',
      priority: 'High',
      dueAtUtc: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      recipient: { employeeId: 'emp_101' },
    });

    // 1. Start task
    let updated = mockTransport.executeTaskAction(task.id, { code: 'start' });
    expect(updated.status).toBe('InProgress');
    expect(updated.allowedActions).toContain('progress');

    // 2. Put on Hold
    updated = mockTransport.executeTaskAction(task.id, { code: 'block', reason: 'Waiting for bitumen supply' });
    expect(updated.status).toBe('Hold');
    expect(updated.allowedActions).toContain('resume');

    // 3. Resume
    updated = mockTransport.executeTaskAction(task.id, { code: 'resume' });
    expect(updated.status).toBe('InProgress');

    // 4. Update progress to 100% and submit for review
    updated = mockTransport.executeTaskAction(task.id, { code: 'submit' });
    expect(updated.status).toBe('InReview');
    expect(updated.progressPercentage).toBe(100);
    expect(updated.allowedActions).toContain('approveReview');

    // 5. Manager Approves Review -> Moves to QA
    updated = mockTransport.executeTaskAction(task.id, { code: 'approveReview' });
    expect(updated.status).toBe('QA');
    expect(updated.allowedActions).toContain('passQA');

    // 6. QA Passes -> Closed
    updated = mockTransport.executeTaskAction(task.id, { code: 'passQA' });
    expect(updated.status).toBe('Closed');
    expect(updated.allowedActions).toContain('reopen');

    // 7. Reopen
    updated = mockTransport.executeTaskAction(task.id, { code: 'reopen', reason: 'Compaction test failed' });
    expect(updated.status).toBe('Reopened');
    expect(updated.allowedActions).toContain('start');
  });

  it('posts comments with actor attribution and timestamps', () => {
    const taskId = 'tsk_101';
    const comment = mockTransport.addComment(taskId, 'Heavy equipment deployed on site.');

    expect(comment.id).toBeDefined();
    expect(comment.content).toBe('Heavy equipment deployed on site.');
    expect(comment.author.name).toBe('Ashok Rao');

    const allComments = mockTransport.getComments(taskId);
    expect(allComments.some((c) => c.content === 'Heavy equipment deployed on site.')).toBe(true);
  });
});
