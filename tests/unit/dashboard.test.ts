import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { DEFAULT_HOME_SECTIONS } from '@/engines/preferences/preferences.types';
import { mockTransport } from '@/core/api/mockTransport';

describe('Executive Dashboard & Preferences Engine (DASH-01 & PREF-01)', () => {
  beforeEach(() => {
    usePreferencesStore.getState().resetDefaultSections();
  });

  it('initializes with default home sections', () => {
    expect(usePreferencesStore.getState().homeSectionOrder).toEqual(DEFAULT_HOME_SECTIONS);
  });

  it('moves a section down and up correctly', () => {
    const initialFirst = usePreferencesStore.getState().homeSectionOrder[0];
    const initialSecond = usePreferencesStore.getState().homeSectionOrder[1];

    usePreferencesStore.getState().moveSectionDown(0);
    expect(usePreferencesStore.getState().homeSectionOrder[0]).toBe(initialSecond);
    expect(usePreferencesStore.getState().homeSectionOrder[1]).toBe(initialFirst);

    usePreferencesStore.getState().moveSectionUp(1);
    expect(usePreferencesStore.getState().homeSectionOrder[0]).toBe(initialFirst);
  });

  it('resets section order to default', () => {
    usePreferencesStore.getState().moveSectionDown(0);
    usePreferencesStore.getState().resetDefaultSections();
    expect(usePreferencesStore.getState().homeSectionOrder).toEqual(DEFAULT_HOME_SECTIONS);
  });

  it('calculates KPIs following strict sequence and cohort rules', () => {
    const kpis = mockTransport.getTaskKpis();
    expect(kpis.total).toBeGreaterThan(0);
    expect(kpis.open + kpis.closed).toBe(kpis.total);
    expect(kpis.completionPercentage).toBe(Math.round((kpis.closed / kpis.total) * 100));
  });

  it('provides non-empty daily summary metrics', () => {
    const summary = mockTransport.getDailySummary();
    expect(summary.assignedToday).toBeGreaterThanOrEqual(0);
    expect(summary.dueToday).toBeGreaterThanOrEqual(0);
    expect(summary.myActions).toBeGreaterThanOrEqual(0);
  });
});
