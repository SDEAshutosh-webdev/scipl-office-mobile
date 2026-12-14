/**
 * SCIPL Office Core Application Configuration
 *
 * All environment-specific values are sourced from `.env` / `process.env`
 * via Babel (Metro/RN) or Vite (Web). Zero hardcoded API URLs.
 */

const DEV_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2', '::1', '[::1]', '0.0.0.0']);

function isValidHostname(hostname: string): boolean {
  if (!hostname) {
    return false;
  }
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    return hostname.length > 2;
  }
  if (hostname.startsWith('.') || hostname.endsWith('.') || hostname.includes('..')) {
    return false;
  }
  const labels = hostname.split('.');
  return labels.every(
    (label) =>
      label.length > 0 &&
      label.length <= 63 &&
      /^[a-zA-Z0-9-]+$/.test(label) &&
      !label.startsWith('-') &&
      !label.endsWith('-')
  );
}

function extractAuthority(candidate: string): string {
  const schemeSep = candidate.indexOf('://');
  if (schemeSep === -1) {
    return '';
  }
  const rest = candidate.slice(schemeSep + 3);
  const endIdx = rest.search(/[/?#]/);
  return endIdx === -1 ? rest : rest.slice(0, endIdx);
}

function hasValidAuthorityPort(authority: string): boolean {
  if (!authority || authority.includes('@')) {
    return false;
  }
  if (authority.startsWith('[')) {
    const closeBracket = authority.indexOf(']');
    if (closeBracket === -1) {
      return false;
    }
    const afterBracket = authority.slice(closeBracket + 1);
    if (afterBracket.startsWith(':')) {
      const portStr = afterBracket.slice(1);
      if (!/^\d{1,5}$/.test(portStr)) {
        return false;
      }
      const portNum = Number(portStr);
      return portNum >= 1 && portNum <= 65535;
    }
    return afterBracket.length === 0;
  }
  const colonIdx = authority.indexOf(':');
  if (colonIdx !== -1) {
    if (authority.indexOf(':', colonIdx + 1) !== -1) {
      return false;
    }
    const portStr = authority.slice(colonIdx + 1);
    if (!/^\d{1,5}$/.test(portStr)) {
      return false;
    }
    const portNum = Number(portStr);
    return portNum >= 1 && portNum <= 65535;
  }
  return true;
}

export function resolveApiBaseUrl(
  envValue: string | undefined = process.env.API_BASE_URL,
  isDev: boolean = typeof __DEV__ !== 'undefined' && Boolean(__DEV__)
): string {
  const candidate = envValue?.trim();
  if (!candidate) {
    return '';
  }
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    return '';
  }
  if (candidate.includes('?') || candidate.includes('#')) {
    return '';
  }
  const authority = extractAuthority(candidate);
  if (!hasValidAuthorityPort(authority)) {
    return '';
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return '';
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return '';
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!isValidHostname(hostname)) {
    return '';
  }
  if (!isDev) {
    if (parsed.protocol !== 'https:') {
      return '';
    }
    if (DEV_LOCAL_HOSTS.has(hostname)) {
      return '';
    }
  }
  return candidate;
}

let devStartupLogged = false;

/**
 * Logs the effective API base URL once during development startup (without credentials/PII).
 */
export function logDevApiBaseUrlOnce(): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__ || devStartupLogged) {
    return;
  }
  devStartupLogged = true;
  console.info(`[SCIPL Config] Effective API_BASE_URL: ${appConfig.apiBaseUrl || '(unconfigured/invalid)'}`);
}

export function resolveTimeoutMs(envValue: string | undefined = process.env.API_TIMEOUT_MS): number {
  const parsed = Number(envValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 15000;
}

export const appConfig = {
  apiBaseUrl: resolveApiBaseUrl(),
  timeoutMs: resolveTimeoutMs(),
  appName: process.env.APP_NAME?.trim() || 'SCIPL Office',
  version: process.env.APP_VERSION?.trim() || '1.0.0',
  defaultTimezone: process.env.DEFAULT_TIMEZONE?.trim() || 'Asia/Kolkata',
  deepLinkScheme: process.env.APP_DEEP_LINK_SCHEME?.trim() || 'sciploffice://',
  webOrigin: process.env.APP_WEB_ORIGIN?.trim() || '',
};
