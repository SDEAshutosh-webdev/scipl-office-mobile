#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const extraArgs = process.argv.slice(2);
const args = ['react-native', 'start', '--reset-cache', ...extraArgs];

console.log('[SCIPL Metro] Starting Metro bundler in mock mode (USE_MOCK_API=true)...');

const child = spawn('npx', args, {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: {
    ...process.env,
    USE_MOCK_API: 'true',
  },
});

child.on('error', (err) => {
  console.error(`[SCIPL Metro] Failed to start Metro: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
