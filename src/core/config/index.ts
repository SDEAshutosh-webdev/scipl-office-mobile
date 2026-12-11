/**
 * SCIPL Office Core Application Configuration
 *
 * In Bare React Native (Community CLI), __DEV__ is a global compile-time
 * boolean constant inlined by Metro/Babel (true in dev, false in release).
 */

function readApiBaseUrlEnv(): string | undefined {
  return process.env.API_BASE_URL;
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
  timeoutMs: 15000,
  appName: 'SCIPL Office',
  version: '1.0.0',
  defaultTimezone: 'Asia/Kolkata',
};
