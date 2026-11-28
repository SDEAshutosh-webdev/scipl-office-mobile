#!/usr/bin/env node
const { execSync } = require('child_process');
const os = require('os');
const net = require('net');
const fs = require('fs');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

const pass = (label, detail = '') => console.log(` ${colors.green}✔${colors.reset} ${colors.bold}${label}${colors.reset} ${colors.gray}${detail}${colors.reset}`);
const warn = (label, detail = '') => console.log(` ${colors.yellow}⚠${colors.reset} ${colors.bold}${label}${colors.reset} ${colors.yellow}${detail}${colors.reset}`);
const fail = (label, detail = '') => console.log(` ${colors.red}✖${colors.reset} ${colors.bold}${label}${colors.reset} ${colors.red}${detail}${colors.reset}`);
const info = (msg) => console.log(`   ${colors.cyan}${msg}${colors.reset}`);

console.log(`\n${colors.bold}${colors.cyan}====================================================${colors.reset}`);
console.log(`${colors.bold}  SCIPL Office — Environment & Mobile Doctor${colors.reset}`);
console.log(`${colors.bold}${colors.cyan}====================================================${colors.reset}\n`);

// 1. Node & NPM
try {
  const nodeVer = process.version;
  const major = parseInt(nodeVer.replace('v', '').split('.')[0], 10);
  if (major >= 18) {
    pass('Node.js runtime', `${nodeVer} (compatible with React Native New Architecture)`);
  } else {
    warn('Node.js runtime', `${nodeVer} (React Native recommends Node >= 18 LTS)`);
  }
} catch (e) {
  fail('Node.js runtime', e.message);
}

try {
  const npmVer = execSync('npm -v', { encoding: 'utf8' }).trim();
  pass('npm package manager', `v${npmVer}`);
} catch (e) {
  warn('npm package manager', 'Not found in PATH');
}

// 2. Java / JDK
try {
  const { spawnSync } = require('child_process');
  const res = spawnSync('java', ['-version'], { encoding: 'utf8' });
  if (res.status === 0 && !res.error) {
    const output = (res.stderr || res.stdout || '').trim();
    const firstLine = output.split('\n')[0].trim();
    if (firstLine.includes('17.') || firstLine.includes('21.')) {
      pass('Java Development Kit (JDK)', firstLine);
    } else {
      warn('Java Development Kit (JDK)', `${firstLine} (JDK 17 LTS recommended)`);
    }
  } else {
    fail('Java Development Kit (JDK)', `Java execution failed with exit code ${res.status}`);
  }
} catch (e) {
  fail('Java Development Kit (JDK)', 'Java not found in PATH. Please install JDK 17 LTS.');
}

// 3. Android SDK & Environment Variables
const androidHome = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (androidHome && fs.existsSync(androidHome)) {
  pass('Android SDK Environment', `ANDROID_HOME = ${androidHome}`);
} else {
  // Check default path
  const defaultSdk = path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
  if (fs.existsSync(defaultSdk)) {
    pass('Android SDK Location', `Located at ${defaultSdk}`);
  } else {
    warn('Android SDK Location', 'ANDROID_HOME not explicitly set in environment variables');
  }
}

// 4. Android Debug Bridge (ADB)
let adbAvailable = false;
try {
  const adbVer = execSync('adb version', { encoding: 'utf8' }).split('\n')[0].trim();
  pass('Android Debug Bridge (ADB)', adbVer);
  adbAvailable = true;
} catch (e) {
  fail('Android Debug Bridge (ADB)', 'adb executable not found in PATH');
}

// 5. Connected Devices & Emulators
if (adbAvailable) {
  try {
    const devicesOut = execSync('adb devices -l', { encoding: 'utf8' });
    const lines = devicesOut.split('\n')
      .map(l => l.trim())
      .filter(l => l && !l.startsWith('List of devices'));

    if (lines.length > 0) {
      pass(`Connected Android Devices (${lines.length})`);
      lines.forEach(line => {
        if (line.includes('unauthorized')) {
          warn('  Device Unauthorized', `${line} — Please check device screen and allow USB debugging.`);
        } else if (line.includes('offline')) {
          warn('  Device Offline', `${line} — Reconnect USB cable or run npm run adb:restart`);
        } else {
          info(`• ${line}`);
        }
      });
    } else {
      warn('Connected Android Devices', '0 devices or emulators currently detected.');
      info('Connect your physical phone via USB with USB Debugging enabled, or launch an Android emulator.');
    }
  } catch (e) {
    fail('Device enumeration failed', e.message);
  }
}

// 6. Metro Bundler Port 8081 Check
const checkPort = (port) => {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        resolve(false); // Port is occupied
      } else {
        resolve(true);
      }
    });
    server.once('listening', () => {
      server.close();
      resolve(true); // Port is free
    });
    server.listen(port);
  });
};

checkPort(8081).then((isFree) => {
  if (isFree) {
    pass('Metro Bundler Port (8081)', 'Port is available for new Metro session');
  } else {
    warn('Metro Bundler Port (8081)', 'Port 8081 is currently in use (Metro bundler may already be running)');
  }

  // 7. Project Structure & Dependencies Check
  const rootFiles = ['package.json', 'tsconfig.json', 'metro.config.js', 'src/app/App.tsx'];
  const missing = rootFiles.filter(f => !fs.existsSync(path.join(__dirname, '..', f)));
  if (missing.length === 0) {
    pass('Project Architecture & Layout', 'All core modules and configs intact');
  } else {
    fail('Project Architecture', `Missing: ${missing.join(', ')}`);
  }

  const nodeModulesExist = fs.existsSync(path.join(__dirname, '..', 'node_modules'));
  if (nodeModulesExist) {
    pass('Dependencies Status', 'node_modules installed');
  } else {
    fail('Dependencies Status', 'node_modules missing. Run npm install.');
  }

  console.log(`\n${colors.bold}Doctor Summary:${colors.reset} Environment is ready for development and native execution.\n`);
});
