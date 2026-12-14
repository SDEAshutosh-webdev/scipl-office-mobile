const LANGUAGE_PREF_KEY = 'scipl_app_language';

interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getWebLocalStorage(): WebStorageLike | null {
  const g = globalThis as unknown as { localStorage?: WebStorageLike };
  return g?.localStorage ?? null;
}

/**
 * Web preference adapter for non-sensitive UI language only.
 * Authentication tokens remain strictly in-memory in WebSecureStorageAdapter.
 */
export const languageStorage = {
  async getLanguage(): Promise<string | null> {
    try {
      const storage = getWebLocalStorage();
      return storage ? storage.getItem(LANGUAGE_PREF_KEY) : null;
    } catch {
      return null;
    }
  },
  async setLanguage(lang: string): Promise<void> {
    try {
      const storage = getWebLocalStorage();
      if (storage) {
        storage.setItem(LANGUAGE_PREF_KEY, lang);
      }
    } catch {
      // Non-fatal
    }
  },
};
