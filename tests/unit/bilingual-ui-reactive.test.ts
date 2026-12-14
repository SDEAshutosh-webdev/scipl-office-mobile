import { StyleSheet } from 'react-native';
import { useLanguageStore } from '@/i18n';

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, jest.fn()],
  };
});

jest.mock('@/i18n', () => {
  const actual = jest.requireActual('@/i18n');
  return {
    ...actual,
    useLanguageStore: Object.assign(
      (selector?: (s: ReturnType<typeof actual.useLanguageStore.getState>) => unknown) => {
        const state = actual.useLanguageStore.getState();
        return selector ? selector(state) : state;
      },
      actual.useLanguageStore
    ),
    useTranslation: () => ({
      language: actual.useLanguageStore.getState().language,
      locale: actual.useLanguageStore.getState().locale,
      setLanguage: actual.useLanguageStore.getState().setLanguage,
      t: (key: string, params?: Record<string, string | number>) =>
        actual.translateForLanguage(actual.useLanguageStore.getState().language, key, params),
      tDynamic: (key: string, params?: Record<string, string | number>, fallback?: string) =>
        actual.translateDynamicKey(actual.useLanguageStore.getState().language, key, params, fallback),
      plural: (baseKey: string, count: number, params?: Record<string, string | number>) =>
        actual.pluralForLanguage(actual.useLanguageStore.getState().language, baseKey, count, params),
    }),
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      text: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      primary: '#1D4ED8',
      primaryLight: '#DBEAFE',
      accent: '#4F46E5',
      accentDark: '#3730A3',
      accentLight: '#EEF2FF',
      surface: '#FFFFFF',
      surfaceElevated: '#F8FAFC',
      border: '#E2E8F0',
      borderSubtle: '#F1F5F9',
      success: '#16A34A',
      successLight: '#DCFCE7',
      warning: '#D97706',
      warningLight: '#FEF3C7',
      danger: '#DC2626',
      dangerLight: '#FEE2E2',
      onPrimary: '#FFFFFF',
    },
    radius: { xs: 4, sm: 6, md: 10, lg: 14, full: 999 },
    elevation: { card: {} },
    typography: {
      body: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 14, lineHeight: 20, fontWeight: '400' },
      label: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 12, lineHeight: 16, fontWeight: '600' },
      caption: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 11, lineHeight: 15, fontWeight: '400' },
      captionMedium: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 11, lineHeight: 15, fontWeight: '600' },
      bodyMedium: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 14, lineHeight: 20, fontWeight: '500' },
      metricSmall: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 18, lineHeight: 22, fontWeight: '700' },
      h3: { fontFamily: 'PlusJakartaSans-Regular', fontSize: 16, lineHeight: 22, fontWeight: '600' },
    },
  }),
}));

import { AppText } from '@/design-system/primitives/AppText';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { DepartmentSummaryCard } from '@/features/dashboard/components/DepartmentSummaryCard';
import { TaskScheduleFields } from '@/features/tasks/components/TaskScheduleFields';
import { TaskComments } from '@/features/tasks/components/TaskComments';

describe('Reactive bilingual UI components', () => {
  afterEach(async () => {
    await useLanguageStore.getState().setLanguage('en');
  });

  it('separates DepartmentSummaryCard status tones from translated display labels', async () => {
    const dept = {
      id: 'dept-1',
      code: 'GIS',
      name: 'GIS',
      leadName: 'A. Kulkarni',
      activeProjects: 4,
      staffCount: 12,
      openTasks: 5,
      overdueTasks: 1,
      completionPercentage: 78,
      statusLabel: 'On track',
    };

    await useLanguageStore.getState().setLanguage('en');
    const enJson = JSON.stringify(DepartmentSummaryCard({ department: dept as never }));
    expect(enJson).toContain('On track');

    await useLanguageStore.getState().setLanguage('mr');
    const mrJson = JSON.stringify(DepartmentSummaryCard({ department: dept as never }));
    expect(mrJson).toContain('सुरळीत');
    expect(mrJson).not.toContain('On track');
  });

  it('strips uppercase transforms and unsafe letterSpacing in Marathi AppText even when caller style sets them', async () => {
    useLanguageStore.setState({ language: 'mr' });
    const el = AppText({
      variant: 'label',
      style: { fontSize: 16, letterSpacing: 1.5, textTransform: 'uppercase' },
      children: 'काम सोपवा',
    });
    const flattened = StyleSheet.flatten((el as { props: { style: unknown } }).props.style as never);
    expect(flattened.letterSpacing).toBe(0);
    expect(flattened.textTransform).toBe('none');
    expect(flattened.lineHeight).toBeGreaterThanOrEqual(24);
  });

  it('translates TaskScheduleFields, TaskComments, and visible ConfirmationDialog when language switches', async () => {
    await useLanguageStore.getState().setLanguage('en');
    const enSched = JSON.stringify(
      TaskScheduleFields({
        schedule: { frequency: 'Weekly', interval: 1, daysOfWeek: [1], startTime: '09:00' },
        onChange: () => undefined,
      })
    );
    expect(enSched).toContain('Recurrence Frequency');

    await useLanguageStore.getState().setLanguage('mr');
    const mrSched = JSON.stringify(
      TaskScheduleFields({
        schedule: { frequency: 'Weekly', interval: 1, daysOfWeek: [1], startTime: '09:00' },
        onChange: () => undefined,
      })
    );
    expect(mrSched).toContain('पुनरावृत्ती वारंवारता');
    expect(mrSched).toContain('साप्ताहिक');

    const mrDialog = JSON.stringify(
      ConfirmationDialog({
        visible: true,
        title: 'Confirm',
        message: 'Proceed?',
        onConfirm: () => undefined,
        onCancel: () => undefined,
      })
    );
    expect(mrDialog).toContain('खात्री करा');
    expect(mrDialog).toContain('रद्द करा');

    const mrComments = JSON.stringify(
      TaskComments({
        comments: [],
        onAddComment: async () => undefined,
      })
    );
    expect(mrComments).toContain('अद्याप कोणतीही टिप्पणी नाही');
  });
});
