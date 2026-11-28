import en from './en.json';
import mr from './mr.json';

export type SupportedLanguage = 'en' | 'mr';

export const translations = {
  en,
  mr,
};

let currentLanguage: SupportedLanguage = 'en';

export const i18n = {
  getLanguage(): SupportedLanguage {
    return currentLanguage;
  },

  setLanguage(lang: SupportedLanguage) {
    currentLanguage = lang;
  },

  t(path: string): string {
    const keys = path.split('.');
    let current: any = translations[currentLanguage] || translations.en;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        // Fallback to English
        let fallback: any = translations.en;
        for (const fKey of keys) {
          if (fallback && typeof fallback === 'object' && fKey in fallback) {
            fallback = fallback[fKey];
          } else {
            return path;
          }
        }
        return typeof fallback === 'string' ? fallback : path;
      }
    }

    return typeof current === 'string' ? current : path;
  },
};
