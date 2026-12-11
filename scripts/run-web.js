#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const viteConfig = path.join(rootDir, 'web', 'vite.config.mjs');

const args = process.argv.slice(2);
const isBuild = args.includes('--build');
const isPreview = args.includes('--preview');
const apiArgIndex = args.indexOf('--api');
const apiOverride =
  apiArgIndex !== -1 && args[apiArgIndex + 1] ? args[apiArgIndex + 1].trim() : undefined;

const apiBaseUrl =
  apiOverride || process.env.API_BASE_URL || 'https://api.office.scipl.internal/api/v1';

const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

const log = (msg) => console.log(`${colors.cyan}[SCIPL Web]${colors.reset} ${msg}`);

console.log(`\n${colors.bold}${colors.cyan}====================================================${colors.reset}`);
console.log(`${colors.bold}  SCIPL Office — Web App Runner${colors.reset}`);
console.log(`${colors.bold}${colors.cyan}====================================================${colors.reset}\n`);
log(`API_BASE_URL: ${apiBaseUrl}`);

const viteArgs = isBuild
  ? ['build', '--config', viteConfig]
  : isPreview
    ? ['preview', '--config', viteConfig, '--port', '3000', '--host', 'localhost']
    : ['--config', viteConfig, '--port', '3000', '--host', 'localhost', '--open'];

if (!isBuild && !isPreview) {
  log('Starting Vite dev server at http://localhost:3000 ...');
  log('Dev mock login phone: 9999999999 (OTP: 123456)');
} else if (isBuild) {
  log('Building production web bundle into web/dist ...');
} else {
  log('Starting production preview server at http://localhost:3000 ...');
}

const child = spawn(process.execPath, [viteCli, ...viteArgs], {
  cwd: rootDir,
  stdio: 'inherit',
  env: {
    ...process.env,
    API_BASE_URL: apiBaseUrl,
  },
});

child.on('exit', (code) => {
  if (code === 0 && isBuild) {
    console.log(`${colors.green}✔ [SCIPL Web]${colors.reset} ${colors.bold}Web build complete (web/dist).${colors.reset}`);
  }
  process.exit(code ?? 0);
});
