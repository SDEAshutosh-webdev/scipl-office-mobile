import { create } from 'zustand';
import en from './en.json';
import mr from './mr.json';
import { languageStorage } from './languageStorage';

export type SupportedLanguage = 'en' | 'mr';

export const translations = {
  en,
  mr,
} as const;

type Primitive = string | number | boolean | null | undefined;

type DotNestedKeys<T> = T extends Primitive
  ? never
  : {
      [K in keyof T & string]: T[K] extends Record<string, unknown>
        ? `${K}.${DotNestedKeys<T[K]>}`
        : K;
    }[keyof T & string];

export type TranslationKey = DotNestedKeys<typeof en>;
export type TranslationParams = Record<string, string | number>;

export function normalizeSupportedLanguage(raw: unknown): SupportedLanguage {
  return raw === 'mr' ? 'mr' : 'en';
}

export function getLocaleTag(lang: SupportedLanguage): 'en-IN' | 'mr-IN' {
  return lang === 'mr' ? 'mr-IN' : 'en-IN';
}

function lookupPath(root: Record<string, unknown>, path: string): string | undefined {
  const keys = path.split('.');
  let current: unknown = root;
  for (const key of keys) {
    if (current && typeof current === 'object' && key in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[key];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, '');
  }
  return template.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (_match, doubleKey, singleKey) => {
    const key = (doubleKey || singleKey) as string;
    const value = params[key];
    if (value !== undefined && value !== null) {
      return String(value);
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(`[i18n] Missing interpolation param "${key}" for template "${template}"`);
    }
    return '';
  });
}

const warnedMissingKeys = new Set<string>();

function resolveTranslationRaw(
  lang: SupportedLanguage,
  path: string,
  params?: TranslationParams,
  fallback?: string
): string {
  const dict = translations[lang] as unknown as Record<string, unknown>;
  const enDict = translations.en as unknown as Record<string, unknown>;

  let raw = lookupPath(dict, path);
  if (raw === undefined) {
    raw = lookupPath(enDict, path);
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      const warnKey = `${lang}:${path}`;
      if (!warnedMissingKeys.has(warnKey)) {
        warnedMissingKeys.add(warnKey);
        console.warn(`[i18n] Missing translation key "${path}" for "${lang}"`);
      }
    }
  }

  if (raw === undefined) {
    if (fallback !== undefined) {
      return fallback;
    }
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      return path;
    }
    return lang === 'mr' ? translations.mr.common.unavailable : translations.en.common.unavailable;
  }
  return interpolate(raw, params);
}

export function translateForLanguage(
  lang: SupportedLanguage,
  path: TranslationKey,
  params?: TranslationParams
): string {
  return resolveTranslationRaw(lang, path, params);
}

export function translateDynamicKey(
  lang: SupportedLanguage,
  path: string,
  params?: TranslationParams,
  fallback?: string
): string {
  return resolveTranslationRaw(lang, path, params, fallback);
}

export function pluralForLanguage(
  lang: SupportedLanguage,
  basePath: string,
  count: number,
  params?: TranslationParams
): string {
  const category = count === 0 ? 'zero' : count === 1 ? 'one' : 'other';
  const candidate = `${basePath}_${category}`;
  const dict = translations[lang] as unknown as Record<string, unknown>;
  const enDict = translations.en as unknown as Record<string, unknown>;
  const hasCandidate =
    lookupPath(dict, candidate) !== undefined || lookupPath(enDict, candidate) !== undefined;
  const resolvedKey = hasCandidate ? candidate : `${basePath}_${count === 1 ? 'one' : 'other'}`;
  return resolveTranslationRaw(lang, resolvedKey, { count, ...params });
}

interface LanguageState {
  language: SupportedLanguage;
  isHydrated: boolean;
  hasUserSelected: boolean;
  languageGeneration: number;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  hydrateLanguage: () => Promise<SupportedLanguage>;
}

let persistQueue: Promise<void> = Promise.resolve();

export const useLanguageStore = create<LanguageState>((set, get) => ({
  language: 'en',
  isHydrated: false,
  hasUserSelected: false,
  languageGeneration: 0,

  setLanguage: async (lang: SupportedLanguage) => {
    const normalized = normalizeSupportedLanguage(lang);
    const nextGen = get().languageGeneration + 1;
    set({
      language: normalized,
      isHydrated: true,
      hasUserSelected: true,
      languageGeneration: nextGen,
    });
    const writePromise = persistQueue
      .catch(() => undefined)
      .then(() => languageStorage.setLanguage(normalized));
    persistQueue = writePromise;
    await writePromise;
  },

  hydrateLanguage: async () => {
    const startGen = get().languageGeneration;
    const stored = await languageStorage.getLanguage();
    const stateAfterRead = get();
    if (stateAfterRead.hasUserSelected || stateAfterRead.languageGeneration !== startGen) {
      return stateAfterRead.language;
    }
    const resolved = normalizeSupportedLanguage(stored);
    set({ language: resolved, isHydrated: true });
    return resolved;
  },
}));

export const i18n = {
  getLanguage(): SupportedLanguage {
    return useLanguageStore.getState().language;
  },

  getLocale(): 'en-IN' | 'mr-IN' {
    return getLocaleTag(useLanguageStore.getState().language);
  },

  setLanguage(lang: SupportedLanguage): void {
    void useLanguageStore.getState().setLanguage(lang);
  },

  t(path: TranslationKey, params?: TranslationParams): string {
    return translateForLanguage(useLanguageStore.getState().language, path, params);
  },

  tDynamic(path: string, params?: TranslationParams, fallback?: string): string {
    return translateDynamicKey(useLanguageStore.getState().language, path, params, fallback);
  },

  plural(basePath: string, count: number, params?: TranslationParams): string {
    return pluralForLanguage(useLanguageStore.getState().language, basePath, count, params);
  },
};

export function useTranslation() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);

  return {
    language,
    locale: getLocaleTag(language),
    setLanguage,
    t: (path: TranslationKey, params?: TranslationParams) =>
      translateForLanguage(language, path, params),
    tDynamic: (path: string, params?: TranslationParams, fallback?: string) =>
      translateDynamicKey(language, path, params, fallback),
    plural: (basePath: string, count: number, params?: TranslationParams) =>
      pluralForLanguage(language, basePath, count, params),
  };
}
