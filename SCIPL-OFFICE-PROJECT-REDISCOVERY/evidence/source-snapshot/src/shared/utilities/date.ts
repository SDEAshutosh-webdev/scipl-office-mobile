/**
 * IST Business Date & Time Utilities
 * India Standard Time (UTC+05:30)
 */

export function getIstNow(): Date {
  return new Date();
}

export function formatIstDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatIstDateTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDueTime(isoString: string): { text: string; isOverdue: boolean } {
  const target = new Date(isoString).getTime();
  const now = Date.now();
  const diffHours = Math.round((target - now) / (3600 * 1000));

  if (diffHours < 0) {
    return { text: `Overdue by ${Math.abs(diffHours)}h`, isOverdue: true };
  }
  if (diffHours < 24) {
    return { text: `Due in ${diffHours}h`, isOverdue: false };
  }
  const diffDays = Math.round(diffHours / 24);
  return { text: `Due in ${diffDays}d`, isOverdue: false };
}
