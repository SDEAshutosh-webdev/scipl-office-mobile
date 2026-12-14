const fs = require('fs');
const path = require('path');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) {
      parsed[key] = val;
    }
  }
  return parsed;
}

function loadEnv(rootDir = path.resolve(__dirname, '..'), options = {}) {
  const { override = false } = options;
  const envPath = path.join(rootDir, '.env');
  const baseEnv = parseEnvFile(envPath);
  const localEnv = parseEnvFile(path.join(rootDir, '.env.local'));
  // Root .env is the sole authoritative source for API_BASE_URL; .env.local cannot override it.
  if (Object.prototype.hasOwnProperty.call(localEnv, 'API_BASE_URL')) {
    delete localEnv.API_BASE_URL;
  }
  const merged = { ...baseEnv, ...localEnv };

  for (const [key, value] of Object.entries(merged)) {
    if (key === 'API_BASE_URL') {
      continue;
    }
    if (override || process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  // Enforce root .env as authoritative for API_BASE_URL (prevent silent inherited env overrides).
  if (Object.prototype.hasOwnProperty.call(baseEnv, 'API_BASE_URL')) {
    process.env.API_BASE_URL = baseEnv.API_BASE_URL;
  } else if (fs.existsSync(envPath) || override) {
    delete process.env.API_BASE_URL;
  }

  return merged;
}

const DEV_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '10.0.2.2', '::1', '[::1]', '0.0.0.0']);

function isValidHostname(hostname) {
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

function extractAuthority(candidate) {
  const schemeSep = candidate.indexOf('://');
  if (schemeSep === -1) {
    return '';
  }
  const rest = candidate.slice(schemeSep + 3);
  const endIdx = rest.search(/[/?#]/);
  return endIdx === -1 ? rest : rest.slice(0, endIdx);
}

function validateApiBaseUrl(rawUrl, isRelease) {
  const candidate = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!candidate) {
    throw new Error('API_BASE_URL is missing. Set API_BASE_URL in root .env.');
  }
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(candidate)) {
    throw new Error(`API_BASE_URL is missing a protocol (http:// or https://): "${candidate}".`);
  }
  if (candidate.includes('?') || candidate.includes('#')) {
    throw new Error(`API_BASE_URL must not contain query strings or fragments: "${candidate}".`);
  }

  const authority = extractAuthority(candidate);
  if (!authority) {
    throw new Error(`API_BASE_URL is missing a hostname: "${candidate}".`);
  }
  if (authority.includes('@')) {
    throw new Error(`API_BASE_URL must not contain embedded credentials: "${candidate}".`);
  }

  if (authority.startsWith('[')) {
    const closeBracket = authority.indexOf(']');
    if (closeBracket === -1) {
      throw new Error(`API_BASE_URL has a malformed IPv6 host: "${candidate}".`);
    }
    const afterBracket = authority.slice(closeBracket + 1);
    if (afterBracket.startsWith(':')) {
      const portStr = afterBracket.slice(1);
      if (!/^\d{1,5}$/.test(portStr)) {
        throw new Error(`API_BASE_URL has an empty or invalid port: "${candidate}".`);
      }
      const portNum = Number(portStr);
      if (portNum < 1 || portNum > 65535) {
        throw new Error(`API_BASE_URL port out of range (1-65535): "${candidate}".`);
      }
    } else if (afterBracket.length > 0) {
      throw new Error(`API_BASE_URL has a malformed host/port: "${candidate}".`);
    }
  } else {
    const colonIdx = authority.indexOf(':');
    if (colonIdx !== -1) {
      if (authority.indexOf(':', colonIdx + 1) !== -1) {
        throw new Error(`API_BASE_URL has a malformed host/port: "${candidate}".`);
      }
      const portStr = authority.slice(colonIdx + 1);
      if (!/^\d{1,5}$/.test(portStr)) {
        throw new Error(`API_BASE_URL has an empty or invalid port: "${candidate}".`);
      }
      const portNum = Number(portStr);
      if (portNum < 1 || portNum > 65535) {
        throw new Error(`API_BASE_URL port out of range (1-65535): "${candidate}".`);
      }
    }
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`API_BASE_URL is malformed: "${candidate}".`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`API_BASE_URL must use http or https protocol: "${candidate}".`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`API_BASE_URL must not contain embedded credentials: "${candidate}".`);
  }
  if (parsed.search || parsed.hash) {
    throw new Error(`API_BASE_URL must not contain query strings or fragments: "${candidate}".`);
  }
  if (!isValidHostname(parsed.hostname)) {
    throw new Error(`API_BASE_URL has a malformed hostname: "${candidate}".`);
  }
  if (isRelease) {
    if (parsed.protocol !== 'https:') {
      throw new Error(`Release builds require HTTPS API_BASE_URL (received "${candidate}").`);
    }
    if (DEV_LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      throw new Error(`Release builds prohibit localhost/loopback API_BASE_URL (received "${candidate}").`);
    }
  }
  return candidate;
}

loadEnv.validateApiBaseUrl = validateApiBaseUrl;
module.exports = loadEnv;

if (require.main === module) {
  const isRelease = process.argv.includes('--release');
  loadEnv(path.resolve(__dirname, '..'), { override: true });
  const validated = validateApiBaseUrl(process.env.API_BASE_URL, isRelease);
  console.log(`API_BASE_URL (${isRelease ? 'release' : 'dev'}): ${validated}`);
}
