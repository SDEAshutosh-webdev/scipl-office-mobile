/**
 * SCIPL Office Core Application Configuration
 *
 * All environment-specific values are sourced from `.env` / `process.env`
 * via Babel (Metro/RN) or Vite (Web). Zero hardcoded API URLs.
 */

export function resolveApiBaseUrl(
  envValue: string | undefined = process.env.API_BASE_URL,
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): string {
  const candidate = envValue?.trim();
  if (!candidate) {
    return '';
  }
  if (!isDev && !candidate.toLowerCase().startsWith('https://')) {
    return '';
  }
  return candidate;
}

export function resolveTimeoutMs(envValue: string | undefined = process.env.API_TIMEOUT_MS): number {
  const parsed = Number(envValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 15000;
}

const APPROVED_DEV_MOCK_VALUES = new Set(['true', '1']);

/**
 * Enables dev-only mock login only when __DEV__ is true AND
 * ENABLE_DEV_MOCK_LOGIN is explicitly 'true' or '1'.
 * Unconditionally false in release builds (!__DEV__).
 */
export function resolveDevMockLoginEnabled(
  envValue: string | undefined = process.env.ENABLE_DEV_MOCK_LOGIN,
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): boolean {
  if (!isDev || envValue === undefined) {
    return false;
  }
  return APPROVED_DEV_MOCK_VALUES.has(String(envValue).trim().toLowerCase());
}

/**
 * Enables presentation-only UI preview fixtures only when __DEV__ is true AND
 * ENABLE_DEV_UI_PREVIEW is explicitly 'true' or '1'.
 * Unconditionally false in release builds (!__DEV__).
 */
export function resolveDevUiPreviewEnabled(
  envValue: string | undefined = process.env.ENABLE_DEV_UI_PREVIEW,
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): boolean {
  if (!isDev || envValue === undefined) {
    return false;
  }
  return APPROVED_DEV_MOCK_VALUES.has(String(envValue).trim().toLowerCase());
}

export const appConfig = {
  apiBaseUrl: resolveApiBaseUrl(),
  timeoutMs: resolveTimeoutMs(),
  appName: process.env.APP_NAME?.trim() || 'SCIPL Office',
  version: process.env.APP_VERSION?.trim() || '1.0.0',
  defaultTimezone: process.env.DEFAULT_TIMEZONE?.trim() || 'Asia/Kolkata',
  deepLinkScheme: process.env.APP_DEEP_LINK_SCHEME?.trim() || 'sciploffice://',
  webOrigin: process.env.APP_WEB_ORIGIN?.trim() || '',
  enableDevMockLogin: resolveDevMockLoginEnabled(),
  devMockLoginPhone: process.env.DEV_MOCK_LOGIN_PHONE?.trim() || '9999999999',
  enableDevUiPreview: resolveDevUiPreviewEnabled(),
};
