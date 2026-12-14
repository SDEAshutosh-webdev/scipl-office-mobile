#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');
const loadEnv = require('./load-env');

const rootDir = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const isBuild = args.includes('--build');
const isPreview = args.includes('--preview');

if (args.some((arg) => arg === '--api' || arg.startsWith('--api='))) {
  console.error('\x1b[31m✖ [SCIPL Web] --api CLI override is disabled. Configure API_BASE_URL in root .env.\x1b[0m');
  process.exit(1);
}

loadEnv(rootDir, { override: true });
try {
  loadEnv.validateApiBaseUrl(process.env.API_BASE_URL, isBuild);
} catch (err) {
  console.error(`\x1b[31m✖ [SCIPL Web] ${err.message}\x1b[0m`);
  process.exit(1);
}

const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const viteConfig = path.join(rootDir, 'web', 'vite.config.mjs');

const apiBaseUrl = process.env.API_BASE_URL || '';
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
