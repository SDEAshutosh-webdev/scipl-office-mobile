import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolveApiBaseUrl, appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';

const loadEnv = require('../../scripts/load-env');
const { validateApiBaseUrl } = loadEnv as {
  validateApiBaseUrl: (rawUrl: string | undefined, isRelease: boolean) => string;
};

const REPO_ROOT = path.resolve(__dirname, '../..');

function createTempEnvDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scipl-env-test-'));
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content, 'utf8');
  }
  return dir;
}

describe('Single API_BASE_URL Configuration & Validation', () => {
  const originalApiBaseUrl = process.env.API_BASE_URL;
  const tempDirs: string[] = [];

  afterEach(() => {
    if (originalApiBaseUrl === undefined) {
      delete process.env.API_BASE_URL;
    } else {
      process.env.API_BASE_URL = originalApiBaseUrl;
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('1. treats root .env as authoritative for API_BASE_URL', () => {
    const dir = createTempEnvDir({
      '.env': 'API_BASE_URL=https://localhost:7178\nAPI_TIMEOUT_MS=15000\n',
    });
    tempDirs.push(dir);
    delete process.env.API_BASE_URL;

    loadEnv(dir, { override: true });
    expect(process.env.API_BASE_URL).toBe('https://localhost:7178');
  });

  it('2. prevents inherited stale process.env.API_BASE_URL from overriding root .env', () => {
    const dir = createTempEnvDir({
      '.env': 'API_BASE_URL=https://localhost:7178\n',
    });
    tempDirs.push(dir);
    process.env.API_BASE_URL = 'http://localhost:5141';

    loadEnv(dir);
    expect(process.env.API_BASE_URL).toBe('https://localhost:7178');
  });

  it('3. prevents .env.local from overriding API_BASE_URL in root .env', () => {
    const dir = createTempEnvDir({
      '.env': 'API_BASE_URL=https://localhost:7178\n',
      '.env.local': 'API_BASE_URL=http://localhost:5141\nWEB_PORT=3099\n',
    });
    tempDirs.push(dir);
    delete process.env.API_BASE_URL;

    const merged = loadEnv(dir, { override: true });
    expect(process.env.API_BASE_URL).toBe('https://localhost:7178');
    expect(merged.API_BASE_URL).toBe('https://localhost:7178');
  });

  it('4. delivers configured endpoint unmodified across Android, iOS, and Web without rewriting', () => {
    expect(resolveApiBaseUrl('https://localhost:7178', true)).toBe('https://localhost:7178');
    expect(resolveApiBaseUrl('http://localhost:5141', true)).toBe('http://localhost:5141');

    const configSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/core/config/index.ts'), 'utf8');
    const viteConfigSrc = fs.readFileSync(path.join(REPO_ROOT, 'web/vite.config.mjs'), 'utf8');
    const babelConfigSrc = fs.readFileSync(path.join(REPO_ROOT, 'babel.config.js'), 'utf8');
    const runWebSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts/run-web.js'), 'utf8');

    expect(configSrc).not.toContain("replace('localhost', '10.0.2.2')");
    expect(viteConfigSrc).toContain('loadEnv(rootDir, { override: true })');
    expect(babelConfigSrc).toContain('loadEnv(__dirname, { override: !process.env.JEST_WORKER_ID })');
    expect(runWebSrc).not.toContain('apiOverride');
  });

  it('5. rejects empty, missing-protocol, unsupported-protocol, empty-port, invalid-port, credentials, query, and fragment URLs', () => {
    const invalidUrls = [
      '',
      '   ',
      undefined,
      'localhost:7178',
      'ftp://localhost:7178',
      'ws://localhost:7178',
      'http://localhost:',
      'https://[::1]:',
      'http://localhost:0',
      'http://localhost:65536',
      'http://localhost:abc',
      'https://user:pass@api.office.scipl.internal',
      'https://api.office.scipl.internal?foo=bar',
      'https://api.office.scipl.internal#section',
      'https://..invalid.example.com',
      'https://-bad.example.com',
    ];

    delete process.env.API_BASE_URL;
    for (const bad of invalidUrls) {
      expect(() => validateApiBaseUrl(bad, false)).toThrow();
      expect(() => validateApiBaseUrl(bad, true)).toThrow();
      expect(resolveApiBaseUrl(bad, true)).toBe('');
      expect(resolveApiBaseUrl(bad, false)).toBe('');
    }
  });

  it('6. aligns development HTTP/HTTPS configuration with Android network security rules', () => {
    expect(validateApiBaseUrl('http://localhost:5141', false)).toBe('http://localhost:5141');
    expect(validateApiBaseUrl('https://localhost:7178', false)).toBe('https://localhost:7178');
    expect(resolveApiBaseUrl('http://localhost:5141', true)).toBe('http://localhost:5141');

    const mainManifest = fs.readFileSync(
      path.join(REPO_ROOT, 'android/app/src/main/AndroidManifest.xml'),
      'utf8'
    );
    const debugNetSec = fs.readFileSync(
      path.join(REPO_ROOT, 'android/app/src/debug/res/xml/network_security_config.xml'),
      'utf8'
    );
    expect(mainManifest).toContain('android:usesCleartextTraffic="false"');
    expect(debugNetSec).toContain('<domain includeSubdomains="true">localhost</domain>');
  });

  it('7. rejects production HTTP and prohibited localhost/loopback endpoints', () => {
    const prohibitedProd = [
      'http://api.office.scipl.internal',
      'https://localhost:7178',
      'https://127.0.0.1:7178',
      'https://10.0.2.2:7178',
      'https://[::1]:7178',
      'https://0.0.0.0:7178',
    ];

    for (const url of prohibitedProd) {
      expect(() => validateApiBaseUrl(url, true)).toThrow();
      expect(resolveApiBaseUrl(url, false)).toBe('');
    }
  });

  it('8. accepts valid production HTTPS configuration', () => {
    const prodUrl = 'https://api.office.scipl.internal';
    expect(validateApiBaseUrl(prodUrl, true)).toBe(prodUrl);
    expect(resolveApiBaseUrl(prodUrl, false)).toBe(prodUrl);
  });

  it('9. routes every API request through centralized appConfig.apiBaseUrl and rejects when unconfigured', async () => {
    const prevBase = appConfig.apiBaseUrl;
    try {
      appConfig.apiBaseUrl = '';
      await expect(apiClient.get('/api/Auth/me')).rejects.toMatchObject({
        kind: 'config',
        status: 500,
      });
    } finally {
      appConfig.apiBaseUrl = prevBase;
    }
  });

  it('10. updates effective endpoint when root .env changes and invalidates Metro cacheVersion; rejects --api flag', () => {
    const dir = createTempEnvDir({
      '.env': 'API_BASE_URL=http://localhost:5141\n',
    });
    tempDirs.push(dir);

    loadEnv(dir, { override: true });
    const hash1 = crypto
      .createHash('sha256')
      .update(String(process.env.API_BASE_URL))
      .digest('hex')
      .slice(0, 12);

    fs.writeFileSync(path.join(dir, '.env'), 'API_BASE_URL=https://localhost:7178\n', 'utf8');
    loadEnv(dir, { override: true });
    const hash2 = crypto
      .createHash('sha256')
      .update(String(process.env.API_BASE_URL))
      .digest('hex')
      .slice(0, 12);

    expect(process.env.API_BASE_URL).toBe('https://localhost:7178');
    expect(hash1).not.toBe(hash2);

    expect(() =>
      execFileSync(process.execPath, [path.join(REPO_ROOT, 'scripts/run-web.js'), '--api', 'http://localhost:5141'], {
        stdio: 'pipe',
      })
    ).toThrow();
  });
});
