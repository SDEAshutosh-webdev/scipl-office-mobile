#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');
const loadEnv = require('./load-env');

const rootDir = path.resolve(__dirname, '..');
loadEnv(rootDir);

const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const viteConfig = path.join(rootDir, 'web', 'vite.config.mjs');

const args = process.argv.slice(2);
const isBuild = args.includes('--build');
const isPreview = args.includes('--preview');
const apiArgIndex = args.indexOf('--api');
const apiOverride =
  apiArgIndex !== -1 && args[apiArgIndex + 1] ? args[apiArgIndex + 1].trim() : undefined;

const apiBaseUrl = apiOverride || process.env.API_BASE_URL || '';
const webHost = process.env.WEB_HOST || 'localhost';
const webPort = String(Number(process.env.WEB_PORT) || 3000);

const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
};

const log = (msg) => console.log(`${colors.cyan}[SCIPL Web]${colors.reset} ${msg}`);
const warn = (msg) => console.log(`${colors.yellow}⚠ [SCIPL Web]${colors.reset} ${msg}`);

console.log(`\n${colors.bold}${colors.cyan}====================================================${colors.reset}`);
console.log(`${colors.bold}  SCIPL Office — Web App Runner${colors.reset}`);
console.log(`${colors.bold}${colors.cyan}====================================================${colors.reset}\n`);

if (!apiBaseUrl) {
  warn('API_BASE_URL is not set in .env or environment.');
} else {
  log(`API_BASE_URL: ${apiBaseUrl}`);
}

const viteArgs = isBuild
  ? ['build', '--config', viteConfig]
  : isPreview
    ? ['preview', '--config', viteConfig, '--port', webPort, '--host', webHost]
    : ['--config', viteConfig, '--port', webPort, '--host', webHost, '--open'];

if (!isBuild && !isPreview) {
  log(`Starting Vite dev server at http://${webHost}:${webPort} ...`);
  const mockLoginOn = ['true', '1'].includes(
    String(process.env.ENABLE_DEV_MOCK_LOGIN || '').trim().toLowerCase()
  );
  if (mockLoginOn) {
    log(`Dev mock login enabled (phone: ${process.env.DEV_MOCK_LOGIN_PHONE || '9999999999'}, OTP: 123456)`);
  }
} else if (isBuild) {
  log('Building production web bundle into web/dist ...');
} else {
  log(`Starting production preview server at http://${webHost}:${webPort} ...`);
}

const child = spawn(process.execPath, [viteCli, ...viteArgs], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    ...(apiBaseUrl ? { API_BASE_URL: apiBaseUrl } : {}),
  },
});

child.on('exit', (code) => {
  if (code === 0 && isBuild) {
    console.log(`${colors.green}✔ [SCIPL Web]${colors.reset} ${colors.bold}Web build complete (web/dist).${colors.reset}`);
  }
  process.exit(code ?? 0);
});
