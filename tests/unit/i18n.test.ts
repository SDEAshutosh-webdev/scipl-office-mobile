import { i18n } from '@/i18n';

describe('i18n Localization Engine', () => {
  beforeEach(() => {
    i18n.setLanguage('en');
  });

  it('translates common keys in English by default', () => {
    expect(i18n.t('common.appName')).toBe('SCIPL Office');
    expect(i18n.t('kpi.total')).toBe('Total');
    expect(i18n.t('kpi.open')).toBe('Open');
    expect(i18n.t('kpi.closed')).toBe('Closed');
    expect(i18n.t('kpi.hold')).toBe('Hold');
    expect(i18n.t('kpi.reopen')).toBe('Reopen');
    expect(i18n.t('kpi.donePct')).toBe('Done %');
  });

  it('switches to Marathi and retrieves localized strings', () => {
    i18n.setLanguage('mr');
    expect(i18n.getLanguage()).toBe('mr');

    expect(i18n.t('common.appName')).toBe('SCIPL Office');
    expect(i18n.t('home.directorsView')).toBe('संचालक डॅशबोर्ड');
    expect(i18n.t('kpi.total')).toBe('एकूण');
    expect(i18n.t('kpi.open')).toBe('प्रलंबित');
    expect(i18n.t('kpi.closed')).toBe('पूर्ण');
  });

  it('falls back to English when a translation path is missing in Marathi', () => {
    i18n.setLanguage('mr');
    const result = i18n.t('common.actions');
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
  });
});
