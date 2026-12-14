import { secureStorageAdapter } from '@/native/adapters/secureStorage.adapter';

const LANGUAGE_PREF_KEY = 'scipl_app_language';

export const languageStorage = {
  async getLanguage(): Promise<string | null> {
    try {
      return await secureStorageAdapter.getItem(LANGUAGE_PREF_KEY);
    } catch {
      return null;
    }
  },
  async setLanguage(lang: string): Promise<void> {
    try {
      await secureStorageAdapter.setItem(LANGUAGE_PREF_KEY, lang);
    } catch {
      // Non-fatal: in-memory language remains active
    }
  },
};
