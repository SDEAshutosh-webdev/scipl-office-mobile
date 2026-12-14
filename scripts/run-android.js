#!/usr/bin/env node
const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');
const { getPortsToReverse } = require('./adb-reverse');

const rootDir = path.resolve(__dirname, '..');
const androidDir = path.join(rootDir, 'android');
const gradlewCmd = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';

const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

const log = (msg) => console.log(`${colors.cyan}[SCIPL Android]${colors.reset} ${msg}`);
const success = (msg) => console.log(`${colors.green}✔ [SCIPL Android]${colors.reset} ${colors.bold}${msg}${colors.reset}`);
const warn = (msg) => console.log(`${colors.yellow}⚠ [SCIPL Android]${colors.reset} ${msg}`);
const error = (msg) => console.log(`${colors.red}✖ [SCIPL Android]${colors.reset} ${msg}`);

console.log(`\n${colors.bold}${colors.cyan}====================================================${colors.reset}`);
console.log(`${colors.bold}  SCIPL Office — Android One-Step Build & Install${colors.reset}`);
console.log(`${colors.bold}${colors.cyan}====================================================${colors.reset}\n`);

// 1. Check Connected Devices
log('Checking connected Android devices via ADB...');
let deviceId = null;
try {
  const devicesOutput = execSync('adb devices -l', { encoding: 'utf8' });
  const lines = devicesOutput
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('List of devices'));

  if (lines.length === 0) {
    warn('No Android devices or emulators found.');
    console.log('   Please connect your Android tablet/phone via USB with USB Debugging enabled,');
    console.log('   or start an Android Virtual Device (AVD) from Android Studio.\n');
  } else {
    const firstLine = lines[0];
    deviceId = firstLine.split(/\s+/)[0];
    if (firstLine.includes('unauthorized')) {
      warn(`Device ${deviceId} is UNAUTHORIZED.`);
      console.log('   👉 Please unlock your device and tap "Always allow from this computer".\n');
    } else {
      success(`Target Device Detected: ${firstLine}`);
    }
  }
} catch (e) {
  warn(`ADB device check warning: ${e.message}`);
}

// 2. Reverse Port Forwarding for Metro & Configured Local Dev API
if (deviceId) {
  try {
    const ports = getPortsToReverse();
    for (const port of ports) {
      execSync(`adb reverse tcp:${port} tcp:${port}`, { stdio: 'ignore' });
    }
    success(`Port Forwarded: adb reverse ${ports.map((p) => `tcp:${p}`).join(', ')} (Metro & Dev API over USB active)`);
  } catch (e) {
    warn(`Could not reverse port: ${e.message}`);
  }
}

// 3. Check if Metro is running on Port 8081; start if needed
const checkMetroPort = () => {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(800);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true); // Metro is running
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      resolve(false);
    });
    socket.connect(8081, '127.0.0.1');
  });
};

async function run() {
  const isMetroRunning = await checkMetroPort();
  if (isMetroRunning) {
    success('Metro Bundler is already running on port 8081.');
  } else {
    log('Metro Bundler is not running. Starting Metro in background...');
    if (process.platform === 'win32') {
      spawn('cmd.exe', ['/c', 'start', 'cmd.exe', '/k', 'npm', 'start'], {
        cwd: rootDir,
        detached: true,
        stdio: 'ignore',
      }).unref();
      success('Launched Metro Bundler in a new command window.');
    } else {
      spawn('npm', ['start'], {
        cwd: rootDir,
        detached: true,
        stdio: 'ignore',
      }).unref();
      success('Launched Metro Bundler in background.');
    }
  }

  // 4. Build and Install via Gradle
  log('Starting Gradle build and install (assembleDebug & installDebug)...');
  const gradlewPath = path.join(androidDir, gradlewCmd);

  if (!fs.existsSync(gradlewPath)) {
    error(`Gradle wrapper not found at ${gradlewPath}`);
    process.exit(1);
  }

  try {
    log(`Executing: ${gradlewCmd} app:installDebug in ${androidDir}`);
    execSync(`${gradlewCmd} app:installDebug`, {
      cwd: androidDir,
      stdio: 'inherit',
    });
    success('Android Debug APK built and installed successfully!');
  } catch (buildErr) {
    warn(`installDebug failed (${buildErr.message}). Attempting assembleDebug + direct adb install...`);
    try {
      execSync(`${gradlewCmd} app:assembleDebug`, {
        cwd: androidDir,
        stdio: 'inherit',
      });
      const apkPath = path.join(
        androidDir,
        'app',
        'build',
        'outputs',
        'apk',
        'debug',
        'app-debug.apk'
      );
      if (fs.existsSync(apkPath)) {
        log(`Installing APK directly to device via adb install -r ${apkPath}...`);
        execSync(`adb install -r "${apkPath}"`, { stdio: 'inherit' });
        success('Direct adb installation succeeded!');
      }
    } catch (fallbackErr) {
      error(`Build & install failed: ${fallbackErr.message}`);
      process.exit(1);
    }
  }

  // 5. Launch Main Activity on Device
  if (deviceId) {
    try {
      log('Launching SCIPL Office on device...');
      execSync('adb shell am start -n com.sciploffice/.MainActivity', {
        stdio: 'inherit',
      });
      success('SCIPL Office launched on device successfully! 🚀\n');
    } catch (e) {
      warn(`Activity launch warning: ${e.message}`);
    }
  } else {
    log('Build finished. Plug in device to install and launch.');
  }
}

run();
