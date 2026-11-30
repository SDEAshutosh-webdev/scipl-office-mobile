/**
 * SCIPL Office Core Application Configuration
 *
 * In Bare React Native (Community CLI), __DEV__ is a global compile-time
 * boolean constant inlined by Metro/Babel (true in dev, false in release).
 *
 * PRODUCTION RELEASE SAFETY:
 * Mock authentication, mock repositories, and synthetic data MUST ONLY be
 * available in development (__DEV__ === true).
 * In production release builds, useMockApi unconditionally evaluates to false (fail-closed).
 */

const APPROVED_MOCK_ENABLE_VALUES = new Set(['true', '1']);

function readMockApiEnv(): string | undefined {
  // In Metro bundles, babel.config.js inlines process.env.USE_MOCK_API directly.
  // In Jest/Node, this reads live process.env.USE_MOCK_API.
  return process.env.USE_MOCK_API;
}

function readApiBaseUrlEnv(): string | undefined {
  return process.env.API_BASE_URL;
}

/**
 * Determines whether the mock API transport is active.
 *
 * - In release builds (!__DEV__), unconditionally returns false (fail-closed).
 * - In development (__DEV__), default is OFF; enables only when USE_MOCK_API
 *   is explicitly set to an approved value ('true' or '1', case-insensitive).
 *   Any other value ('false', '0', '', 'maybe', undefined, etc.) disables mock mode.
 */
export function resolveUseMockApi(
  envValue: string | undefined = readMockApiEnv(),
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): boolean {
  if (!isDev || envValue === undefined) {
    return false;
  }

  const normalized = String(envValue).trim().toLowerCase();
  return APPROVED_MOCK_ENABLE_VALUES.has(normalized);
}

const DEFAULT_API_BASE_URL = 'https://api.office.scipl.internal/api/v1';

export function resolveApiBaseUrl(
  envValue: string | undefined = readApiBaseUrlEnv(),
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): string {
  const candidate = envValue?.trim();
  if (!candidate) {
    return DEFAULT_API_BASE_URL;
  }
  if (!isDev && !candidate.toLowerCase().startsWith('https://')) {
    return DEFAULT_API_BASE_URL;
  }
  return candidate;
}

export const appConfig = {
  apiBaseUrl: resolveApiBaseUrl(),
  useMockApi: resolveUseMockApi(),
  timeoutMs: 15000,
  appName: 'SCIPL Office',
  version: '1.0.0',
  defaultTimezone: 'Asia/Kolkata',
};
