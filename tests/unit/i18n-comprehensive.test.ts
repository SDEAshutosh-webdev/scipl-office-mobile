import fs from 'fs';
import path from 'path';
import { AppError, getLocalizedErrorMessage } from '@/core/errors/AppError';
import { resolveTypographyStyle } from '@/design-system/tokens/typography';
import { useDashboardFilterStore } from '@/features/dashboard/stores/dashboardFilter.store';
import { useSessionStore } from '@/engines/session/session.service';
import {
  i18n,
  normalizeSupportedLanguage,
  translateDynamicKey,
  translations,
  useLanguageStore,
} from '@/i18n';
import { languageStorage } from '@/i18n/languageStorage';
import {
  formatCompactCurrency,
  formatNumber,
  formatPercent,
  getLocalizedName,
} from '@/shared/utilities/formatting';
import { formatIstDate, formatRelativeDueTime } from '@/shared/utilities/date';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      Object.assign(out, flattenKeys(v as Record<string, unknown>, key));
    } else if (typeof v === 'string') {
      out[key] = v;
    }
  }
  return out;
}

function extractPlaceholders(str: string): string[] {
  const matches = str.match(/\{\{(\w+)\}\}|\{(\w+)\}/g) || [];
  return matches.sort();
}

describe('Bilingual English & Marathi Foundation (Quality Gates & Regression)', () => {
  afterEach(async () => {
    await useLanguageStore.getState().setLanguage('en');
    useDashboardFilterStore.getState().resetFilters();
    jest.restoreAllMocks();
  });

  it('passes automated EN/MR key parity, non-empty value, and interpolation consistency gates', () => {
    const enFlat = flattenKeys(translations.en as unknown as Record<string, unknown>);
    const mrFlat = flattenKeys(translations.mr as unknown as Record<string, unknown>);

    const enKeys = Object.keys(enFlat).sort();
    const mrKeys = Object.keys(mrFlat).sort();

    expect(enKeys).toEqual(mrKeys);
    expect(enKeys.length).toBeGreaterThanOrEqual(130);

    for (const key of enKeys) {
      expect(enFlat[key].trim().length).toBeGreaterThan(0);
      expect(mrFlat[key].trim().length).toBeGreaterThan(0);
      expect(extractPlaceholders(mrFlat[key])).toEqual(extractPlaceholders(enFlat[key]));
    }
  });

  it('defaults to English, persists selected language, and safely falls back on invalid stored values', async () => {
    expect(normalizeSupportedLanguage(null)).toBe('en');
    expect(normalizeSupportedLanguage('fr')).toBe('en');
    expect(normalizeSupportedLanguage(123)).toBe('en');
    expect(normalizeSupportedLanguage('mr')).toBe('mr');

    const setSpy = jest.spyOn(languageStorage, 'setLanguage').mockResolvedValue(undefined);
    await useLanguageStore.getState().setLanguage('mr');
    expect(useLanguageStore.getState().language).toBe('mr');
    expect(setSpy).toHaveBeenCalledWith('mr');

    useLanguageStore.setState({ language: 'en', isHydrated: false, hasUserSelected: false });
    jest.spyOn(languageStorage, 'getLanguage').mockResolvedValue('invalid-lang');
    const hydrated = await useLanguageStore.getState().hydrateLanguage();
    expect(hydrated).toBe('en');
    expect(useLanguageStore.getState().language).toBe('en');
  });

  it('supports named interpolation, plurals, and missing-key fallback', () => {
    i18n.setLanguage('mr');
    expect(i18n.t('auth.otpSentPrompt', { phone: '9822012345' })).toContain('+91 9822012345');
    expect(i18n.plural('org.staffCount', 5)).toBe('5 कर्मचारी');

    i18n.setLanguage('en');
    expect(i18n.plural('org.staffCount', 1)).toBe('1 staff');
    expect(i18n.t('nonexistent.key.path' as never)).toBe('nonexistent.key.path');
  });

  it('formats Indian numbers, percentages, Lakh/Crore currency, and IST dates with null safety', () => {
    expect(formatNumber(null, 'en')).toBe('—');
    expect(formatPercent(undefined, 'mr')).toBe('—');
    expect(formatCompactCurrency(null, 'INR', 'mr')).toBe('—');

    expect(formatNumber(125000, 'en')).toBe('1,25,000');
    expect(formatCompactCurrency(19300000, 'INR', 'en')).toBe('₹1.93 Cr');
    expect(formatCompactCurrency(19300000, 'INR', 'mr')).toBe('₹1.93 कोटी');
    expect(formatCompactCurrency(1250000, 'INR', 'mr')).toBe('₹12.5 लाख');

    expect(formatIstDate(null, 'mr')).toBe('—');
    expect(formatIstDate('2026-12-14T10:00:00Z', 'en')).toContain('2026');
    const futureIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
    expect(formatRelativeDueTime(futureIso, 'mr').text).toContain('दिवसांत');
  });

  it('resolves localized API master-data names with fallback to primary name', () => {
    expect(getLocalizedName({ name: 'Pune', nameLocal: 'पुणे' }, 'mr')).toBe('पुणे');
    expect(getLocalizedName({ name: 'Pune', nameLocal: null }, 'mr')).toBe('Pune');
    expect(getLocalizedName({ name: 'Pune', nameLocal: 'पुणे' }, 'en')).toBe('Pune');
  });

  it('maps API error codes and kinds to localized Marathi and English messages without raw exceptions', () => {
    const netErr = new AppError({ title: 'Raw Network Stack', status: 0 });
    expect(getLocalizedErrorMessage(netErr, 'en')).toContain('Network connection');
    expect(getLocalizedErrorMessage(netErr, 'mr')).toContain('इंटरनेट');

    const otpErr = new AppError({ title: 'Invalid OTP', status: 400, code: 'INVALID_OTP' });
    expect(getLocalizedErrorMessage(otpErr, 'mr')).toContain('OTP');

    const wfErr = new AppError({
      title: 'Bad transition',
      status: 400,
      code: 'INVALID_WORKFLOW_TRANSITION',
    });
    expect(getLocalizedErrorMessage(wfErr, 'mr')).toContain('कार्यप्रवाह');

    expect(getLocalizedErrorMessage(new Error('SQL syntax error'), 'mr')).not.toContain('SQL');

    const devErr = new AppError({
      title: 'Authenticated feature requests to real backend APIs are blocked during a development-only login session.',
      status: 403,
      code: 'DEV_MOCK_API_BLOCKED',
    });
    expect(getLocalizedErrorMessage(devErr, 'en')).toContain('development-only login session');
    expect(getLocalizedErrorMessage(devErr, 'mr')).toContain('केवळ विकास लॉगिन सत्रात');
  });

  it('removes negative letterSpacing and applies Marathi font fallback in resolveTypographyStyle', () => {
    const base = { fontFamily: 'PlusJakartaSans-Regular', fontSize: 28, lineHeight: 34, letterSpacing: -0.8 };
    const mrStyle = resolveTypographyStyle(base, true);
    expect(mrStyle.letterSpacing).toBe(0);
    expect(mrStyle.lineHeight).toBeGreaterThan(34);
  });

  it('preserves authentication session and dashboard filters when switching languages', async () => {
    useDashboardFilterStore.getState().setPeriod('month');
    useDashboardFilterStore.getState().setDivisionId('div-1');
    const authBefore = useSessionStore.getState().isAuthenticated;

    await useLanguageStore.getState().setLanguage('mr');
    expect(useDashboardFilterStore.getState().period).toBe('month');
    expect(useDashboardFilterStore.getState().divisionId).toBe('div-1');
    expect(useSessionStore.getState().isAuthenticated).toBe(authBefore);
  });

  it('prevents delayed hydration from overwriting a user-selected language', async () => {
    let resolveStored!: (value: string | null) => void;
    const delayedRead = new Promise<string | null>((resolve) => {
      resolveStored = resolve;
    });
    const spy = jest.spyOn(languageStorage, 'getLanguage').mockReturnValueOnce(delayedRead);

    useLanguageStore.setState({ language: 'en', isHydrated: false, hasUserSelected: false });
    const hydrationPromise = useLanguageStore.getState().hydrateLanguage();
    await useLanguageStore.getState().setLanguage('mr');

    resolveStored('en');
    const resolved = await hydrationPromise;
    expect(resolved).toBe('mr');
    expect(useLanguageStore.getState().language).toBe('mr');
    spy.mockRestore();
  });

  it('serializes rapid language changes so the latest selection persists', async () => {
    await Promise.all([
      useLanguageStore.getState().setLanguage('mr'),
      useLanguageStore.getState().setLanguage('en'),
      useLanguageStore.getState().setLanguage('mr'),
    ]);
    expect(useLanguageStore.getState().language).toBe('mr');
    await expect(languageStorage.getLanguage()).resolves.toBe('mr');
  });

  it('never leaks raw dot-keys in production and strips missing interpolation params', () => {
    const prevDev = (globalThis as { __DEV__?: boolean }).__DEV__;
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    try {
      expect(translateDynamicKey('mr', 'nonexistent.missing.key')).toBe(translations.mr.common.unavailable);
      expect(translateDynamicKey('en', 'nonexistent.missing.key')).toBe(translations.en.common.unavailable);
      expect(i18n.t('auth.otpSentPrompt', {})).not.toContain('{{phone}}');
    } finally {
      (globalThis as { __DEV__?: boolean }).__DEV__ = prevDev;
    }
  });

  it('preserves authoritative HomeScreen workforce metrics, responsive LoginScreen layout, and accessible web viewport', () => {
    const root = path.resolve(__dirname, '../..');
    const homeSource = fs.readFileSync(
      path.join(root, 'src/features/dashboard/screens/HomeScreen.tsx'),
      'utf8'
    );
    expect(homeSource).not.toContain('workforce?.totalProjects ??');
    expect(homeSource).not.toContain('workforce?.totalStaff ??');

    const loginSource = fs.readFileSync(
      path.join(root, 'src/features/auth/screens/LoginScreen.tsx'),
      'utf8'
    );
    expect(loginSource).toContain('topLanguageRow');
    expect(loginSource).toContain('brandTextWrap');

    const htmlSource = fs.readFileSync(path.join(root, 'web/index.html'), 'utf8');
    expect(htmlSource).not.toContain('user-scalable=no');
    expect(htmlSource).not.toContain('maximum-scale=1.0');
  });
});
