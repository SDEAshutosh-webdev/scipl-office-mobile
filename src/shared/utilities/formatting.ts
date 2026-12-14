import { i18n, SupportedLanguage } from '@/i18n';

function resolveNumberLocale(lang: SupportedLanguage): string {
  // Always use Indian grouping with Latin numerals (0-9) for operational clarity
  return lang === 'mr' ? 'mr-IN-u-nu-latn' : 'en-IN';
}

function safeFormatNumber(value: number, lang: SupportedLanguage, options?: Intl.NumberFormatOptions): string {
  try {
    return new Intl.NumberFormat(resolveNumberLocale(lang), options).format(value);
  } catch {
    return new Intl.NumberFormat('en-IN', options).format(value);
  }
}

export function formatNumber(
  value: number | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return safeFormatNumber(value, lang);
}

export function formatPercent(
  value: number | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return `${safeFormatNumber(value, lang, { maximumFractionDigits: 1 })}%`;
}

export function formatCurrency(
  amount: number | null | undefined,
  currency: string = 'INR',
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  const prefix = currency === 'INR' ? '₹' : `${currency} `;
  return `${prefix}${safeFormatNumber(amount, lang, { maximumFractionDigits: 0 })}`;
}

export function formatCompactCurrency(
  amount: number | null | undefined,
  currency: string = 'INR',
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  const prefix = currency === 'INR' ? '₹' : `${currency} `;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 10000000) {
    const crores = abs / 10000000;
    const unit = lang === 'mr' ? 'कोटी' : 'Cr';
    return `${sign}${prefix}${crores.toFixed(2)} ${unit}`;
  }
  if (abs >= 100000) {
    const lakhs = abs / 100000;
    const unit = lang === 'mr' ? 'लाख' : 'L';
    return `${sign}${prefix}${lakhs.toFixed(1)} ${unit}`;
  }
  return formatCurrency(amount, currency, lang);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function maskPhoneNumber(phone: string): string {
  if (phone.length < 10) return phone;
  return `${phone.substring(0, 3)}****${phone.substring(phone.length - 3)}`;
}

/**
 * Resolves localized backend master-data name (e.g., division/department/project/role).
 * Falls back to `name` when `nameLocal` is unavailable.
 */
export function getLocalizedName(
  item: { name: string; nameLocal?: string | null } | null | undefined,
  lang: SupportedLanguage = i18n.getLanguage()
): string {
  if (!item) return '—';
  if (lang === 'mr' && item.nameLocal && item.nameLocal.trim()) {
    return item.nameLocal.trim();
  }
  return item.name;
}
