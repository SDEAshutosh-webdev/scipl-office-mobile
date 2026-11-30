export type PeriodPreset = 'today' | 'week' | 'month' | 'custom';

export interface PeriodQueryParams {
  from: string;
  to: string;
  timeZone: string;
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Converts a UI PeriodPreset into OpenAPI-compliant `from`, `to`, and `timeZone`
 * query parameters (`date` YYYY-MM-DD and IANA timezone).
 */
export function resolvePeriodQueryParams(
  period: PeriodPreset = 'today',
  customRange?: { from?: string; to?: string; timeZone?: string },
  now: Date = new Date()
): PeriodQueryParams {
  const timeZone = customRange?.timeZone || getDeviceTimeZone();
  const today = formatIsoDate(now);

  if (period === 'custom' && customRange?.from && customRange?.to) {
    return { from: customRange.from, to: customRange.to, timeZone };
  }

  if (period === 'week') {
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - 6);
    return { from: formatIsoDate(weekStart), to: today, timeZone };
  }

  if (period === 'month') {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: formatIsoDate(monthStart), to: today, timeZone };
  }

  return { from: today, to: today, timeZone };
}

/**
 * Derives a PeriodPreset from `from` and `to` query params for local preset compatibility.
 */
export function derivePeriodPresetFromRange(from?: string, to?: string): PeriodPreset {
  if (!from || !to || from === to) {
    return 'today';
  }
  const diffMs = Date.parse(to) - Date.parse(from);
  if (Number.isNaN(diffMs)) {
    return 'today';
  }
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 7) {
    return 'week';
  }
  if (diffDays <= 31) {
    return 'month';
  }
  return 'custom';
}
