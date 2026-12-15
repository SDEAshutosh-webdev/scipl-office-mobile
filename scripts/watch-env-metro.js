#!/usr/bin/env node
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const loadEnv = require('./load-env');
const { runAdbReverse } = require('./adb-reverse');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const rnCliPath = path.join(rootDir, 'node_modules', 'react-native', 'cli.js');
const extraArgs = process.argv.slice(2);

let metroChild = null;
let restartInFlight = false;
let pendingRestart = false;
let shuttingDown = false;
let debounceTimer = null;
let lastEnvHash = readEnvHash();

function readEnvHash() {
  if (!fs.existsSync(envPath)) {
    return '';
  }
  return crypto.createHash('sha256').update(fs.readFileSync(envPath, 'utf8')).digest('hex');
}

function stopMetro() {
  return new Promise((resolve) => {
    if (!metroChild || metroChild.exitCode !== null || metroChild.killed) {
      metroChild = null;
      resolve();
      return;
    }

    const child = metroChild;
    const forceKillTimer = setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }, 3000);

    child.once('exit', () => {
      clearTimeout(forceKillTimer);
      if (metroChild === child) {
        metroChild = null;
      }
      resolve();
    });

    child.kill('SIGTERM');
  });
}

function startMetro() {
  loadEnv(rootDir, { override: true });
  const apiUrl = loadEnv.validateApiBaseUrl(process.env.API_BASE_URL, false);
  console.log(`\n[SCIPL Metro Watch] Starting Metro with API_BASE_URL=${apiUrl}`);
  runAdbReverse();

  const child = spawn(process.execPath, [rnCliPath, 'start', ...extraArgs], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env },
  });

  metroChild = child;

  child.on('exit', (code, signal) => {
    if (metroChild === child) {
      metroChild = null;
    }
    if (!shuttingDown && !restartInFlight && signal !== 'SIGTERM' && signal !== 'SIGKILL') {
      console.log(`[SCIPL Metro Watch] Metro exited (code=${code ?? 'null'}). Waiting for .env changes or Ctrl+C.`);
    }
  });
}

async function restartForEnvChange() {
  if (shuttingDown) {
    return;
  }
  if (restartInFlight) {
    pendingRestart = true;
    return;
  }

  restartInFlight = true;
  try {
    do {
      pendingRestart = false;
      loadEnv(rootDir, { override: true });
      try {
        loadEnv.validateApiBaseUrl(process.env.API_BASE_URL, false);
      } catch (err) {
        console.warn(`\n[SCIPL Metro Watch] Skipping restart due to invalid .env: ${err.message}`);
        continue;
      }

      console.log('\n[SCIPL Metro Watch] .env changed — restarting Metro and refreshing adb reverse...');
      await stopMetro();
      if (!shuttingDown) {
        startMetro();
      }
    } while (pendingRestart && !shuttingDown);
  } finally {
    restartInFlight = false;
  }
}

function scheduleRestart() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    const nextHash = readEnvHash();
    if (nextHash === lastEnvHash) {
      return;
    }
    lastEnvHash = nextHash;
    void restartForEnvChange();
  }, 300);
}

async function shutdown() {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }
  await stopMetro();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());

try {
  startMetro();
} catch (err) {
  console.error(`[SCIPL Metro Watch] Startup failed: ${err.message}`);
  process.exit(1);
}

fs.watch(rootDir, (_eventType, filename) => {
  if (filename && filename.toString() === '.env') {
    scheduleRestart();
  }
});

console.log('[SCIPL Metro Watch] Watching .env for changes. Press Ctrl+C to stop.\n');
