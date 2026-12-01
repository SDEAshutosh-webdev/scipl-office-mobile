import {
  computeTaskOverview,
  groupTasksToRows,
  sortTasks,
} from '@/features/tasks/screens/TaskListScreen';
import { mockTransport } from '@/core/api/mockTransport';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Gate D — Tasks Tab Aggregation, Sorting & Grouping', () => {
  it('computes task overview counts without double-counting overlapping statuses', () => {
    const tasks = mockTransport.listTasks(undefined, MD_TEST_AUTH_CONTEXT);
    const overview = computeTaskOverview(tasks);
    expect(overview.total).toBe(tasks.length);
    expect(overview.open + overview.closed).toBe(overview.total);
    expect(overview.hold).toBeLessThanOrEqual(overview.open);
    expect(overview.reopened).toBeLessThanOrEqual(overview.open);
  });

  it('sorts by priority and groups by division and employee cleanly', () => {
    const tasks = mockTransport.listTasks(undefined, MD_TEST_AUTH_CONTEXT);
    const sorted = sortTasks(tasks, 'priority');
    expect(sorted[0].priority).toBe('Urgent');

    const byDivision = groupTasksToRows(sorted, 'division');
    expect(byDivision.some((r) => r.type === 'header')).toBe(true);

    const byEmployee = groupTasksToRows(sorted, 'employee');
    expect(byEmployee.some((r) => r.type === 'header')).toBe(true);
  });

  it('filters tasks by divisionId in mockTransport.listTasks', () => {
    const div1Tasks = mockTransport.listTasks({ divisionId: '1' }, MD_TEST_AUTH_CONTEXT);
    expect(div1Tasks.length).toBeGreaterThan(0);
    expect(div1Tasks.every((t) => t.divisionName === 'Ward Infrastructure & Civil')).toBe(true);
  });
});
