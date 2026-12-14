import { i18n, SupportedLanguage } from '@/i18n';

/**
 * IST Business Date & Time Utilities
 * India Standard Time (UTC+05:30)
 */

function resolveDateLocale(lang: SupportedLanguage): string {
  return lang === 'mr' ? 'mr-IN-u-nu-latn' : 'en-IN';
}

export function getIstNow(): Date {
  return new Date();
}

export function formatIstDate(
  isoString: string | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleDateString(resolveDateLocale(lang), {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
}

export function formatIstTime(
  isoString: string | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleTimeString(resolveDateLocale(lang), {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

export function formatIstDateTime(
  isoString: string | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return d.toLocaleDateString(resolveDateLocale(lang), {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}

export function formatDateRange(
  fromIso: string | null | undefined,
  toIso: string | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (!fromIso && !toIso) return '—';
  return `${formatIstDate(fromIso, lang)} – ${formatIstDate(toIso, lang)}`;
}

export function formatRelativeDueTime(
  isoString: string,
  lang: SupportedLanguage = i18n.getLanguage()
): { text: string; isOverdue: boolean } {
  const target = new Date(isoString).getTime();
  const now = Date.now();
  const diffHours = Math.round((target - now) / (3600 * 1000));

  if (diffHours < 0) {
    const hours = Math.abs(diffHours);
    return {
      text: lang === 'mr' ? `${hours} तास उशीर` : `Overdue by ${hours}h`,
      isOverdue: true,
    };
  }
  if (diffHours < 24) {
    return {
      text: lang === 'mr' ? `${diffHours} तासांत मुदत` : `Due in ${diffHours}h`,
      isOverdue: false,
    };
  }
  const diffDays = Math.round(diffHours / 24);
  return {
    text: lang === 'mr' ? `${diffDays} दिवसांत मुदत` : `Due in ${diffDays}d`,
    isOverdue: false,
  };
}
