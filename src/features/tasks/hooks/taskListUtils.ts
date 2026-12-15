import type { TaskItem, TaskPriority } from '@/contracts/models';
import type { TranslationKey } from '@/i18n';

export type TaskSortOption = 'due' | 'priority' | 'newest';
export type TaskGroupOption = 'none' | 'date' | 'division' | 'employee';

export interface TaskListOverview {
  total: number;
  open: number;
  closed: number;
  hold: number;
  reopened: number;
  dueToday: number;
  overdue: number;
  completionPercentage: number;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  Urgent: 0,
  High: 1,
  Normal: 2,
  Low: 3,
};

export const STATUS_FILTER_OPTIONS: Array<{ key: string; labelKey: TranslationKey }> = [
  { key: 'all', labelKey: 'tasks.statusAll' },
  { key: 'open', labelKey: 'tasks.statusOpen' },
  { key: 'InProgress', labelKey: 'tasks.statusInProgress' },
  { key: 'InReview', labelKey: 'tasks.statusInReview' },
  { key: 'QA', labelKey: 'tasks.statusQa' },
  { key: 'Closed', labelKey: 'tasks.statusClosed' },
  { key: 'Hold', labelKey: 'tasks.statusHold' },
  { key: 'Reopened', labelKey: 'tasks.statusReopened' },
];

export const SORT_LABEL_KEYS: Record<TaskSortOption, TranslationKey> = {
  due: 'tasks.sortDue',
  priority: 'tasks.sortPriority',
  newest: 'tasks.sortNewest',
};

export const GROUP_LABEL_KEYS: Record<TaskGroupOption, TranslationKey> = {
  none: 'tasks.groupNone',
  date: 'tasks.groupDate',
  division: 'tasks.groupDivision',
  employee: 'tasks.groupEmployee',
};

export function computeTaskOverview(
  tasks: readonly TaskItem[],
  nowMs = Date.now()
): TaskListOverview {
  const total = tasks.length;
  const closed = tasks.filter((t) => t.status === 'Closed').length;
  const open = total - closed;
  const hold = tasks.filter((t) => t.status === 'Hold').length;
  const reopened = tasks.filter((t) => t.status === 'Reopened').length;

  const todayStr = new Date(nowMs).toISOString().split('T')[0];
  let dueToday = 0;
  let overdue = 0;
  for (const t of tasks) {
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
  };
}

export function sortTasks(tasks: readonly TaskItem[], sortBy: TaskSortOption): TaskItem[] {
  const copy = [...tasks];
  copy.sort((a, b) => {
    if (sortBy === 'priority') {
      return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
    }
    if (sortBy === 'newest') {
      return new Date(b.assignedAtUtc).getTime() - new Date(a.assignedAtUtc).getTime();
    }
    return new Date(a.dueAtUtc).getTime() - new Date(b.dueAtUtc).getTime();
  });
  return copy;
}

export type TaskListRow =
  | { type: 'header'; id: string; title: string; count: number }
  | { type: 'task'; id: string; task: TaskItem };

export function groupTasksToRows(
  tasks: readonly TaskItem[],
  groupBy: TaskGroupOption
): TaskListRow[] {
  if (groupBy === 'none') {
    return tasks.map((task) => ({ type: 'task', id: task.id, task }));
  }

  const groups = new Map<string, TaskItem[]>();
  for (const task of tasks) {
    let key = 'Other';
    if (groupBy === 'date') {
      key = task.dueAtUtc ? task.dueAtUtc.split('T')[0] : 'No due date';
    } else if (groupBy === 'division') {
      key = task.divisionName || 'Unassigned Division';
    } else if (groupBy === 'employee') {
      key = task.assignedTo?.name || 'Unassigned';
    }
    const existing = groups.get(key) ?? [];
    existing.push(task);
    groups.set(key, existing);
  }

  const rows: TaskListRow[] = [];
  for (const [title, items] of groups.entries()) {
    rows.push({ type: 'header', id: `hdr_${title}`, title, count: items.length });
    for (const task of items) {
      rows.push({ type: 'task', id: task.id, task });
    }
  }
  return rows;
}
