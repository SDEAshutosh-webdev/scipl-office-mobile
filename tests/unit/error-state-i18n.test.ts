import { AppError } from '@/core/errors/AppError';
import { useLanguageStore } from '@/i18n';

jest.mock('@/i18n', () => {
  const actual = jest.requireActual('@/i18n');
  return {
    ...actual,
    useTranslation: () => ({
      language: actual.useLanguageStore.getState().language,
      locale: actual.useLanguageStore.getState().locale,
      setLanguage: actual.useLanguageStore.getState().setLanguage,
      t: (key: string, params?: Record<string, string | number>) =>
        actual.translateForLanguage(actual.useLanguageStore.getState().language, key, params),
      plural: (baseKey: string, count: number, params?: Record<string, string | number>) =>
        actual.pluralForLanguage(actual.useLanguageStore.getState().language, baseKey, count, params),
    }),
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      warning: '#D97706',
      warningLight: '#FEF3C7',
      textSecondary: '#475569',
      textMuted: '#64748B',
    },
    radius: { md: 10 },
  }),
}));

// Import after mocks so ErrorState renders its element tree cleanly outside a React dispatcher
import { ErrorState } from '@/design-system/components/ErrorState';

describe('ErrorState bilingual localization', () => {
  afterEach(async () => {
    await useLanguageStore.getState().setLanguage('en');
  });

  it('renders localized English and Marathi messages for AppError and dev_mock_blocked', async () => {
    const netErr = new AppError({ title: 'Raw Network Error', status: 0 });
    const devErr = new AppError({
      title: 'Authenticated feature requests to real backend APIs are blocked during a development-only login session.',
      status: 403,
      code: 'DEV_MOCK_API_BLOCKED',
    });

    await useLanguageStore.getState().setLanguage('en');
    const enTree = ErrorState({ error: netErr, onRetry: () => undefined });
    const enText = JSON.stringify(enTree);
    expect(enText).toContain('Network connection is unavailable');
    expect(enText).toContain('Retry');

    await useLanguageStore.getState().setLanguage('mr');
    const mrTree = ErrorState({ error: devErr, onRetry: () => undefined });
    const mrText = JSON.stringify(mrTree);
    expect(mrText).toContain('केवळ विकास लॉगिन सत्रात');
    expect(mrText).toContain('पुन्हा प्रयत्न करा');
    expect(mrText).toContain('माहिती सध्या उपलब्ध नाही');
  });
});
