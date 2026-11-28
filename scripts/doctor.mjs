import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  ANDROID_DIR,
  IS_WINDOWS,
  colors,
  statusBadges,
  execSafe,
  execCommand,
  getJavaVersionInfo,
  getAndroidSdkInfo,
  getAdbPath,
  checkWindowsLongPaths,
  checkPortUsage,
} from './common.mjs';

function header(title) {
  console.log(`\n${colors.bright}${colors.cyan}=== ${title} ===${colors.reset}`);
}

function item(name, status, details, remediation = null) {
  const badge = statusBadges[status] || `[${status}]`;
  console.log(`  ${badge} ${colors.bright}${name}${colors.reset}`);
  if (details) {
    const lines = Array.isArray(details) ? details : [details];
    for (const l of lines) {
      console.log(`         ${colors.dim}${l}${colors.reset}`);
    }
  }
  if (remediation && (status === 'WARNING' || status === 'FAIL' || status === 'NOT_VERIFIED')) {
    console.log(`         ${colors.yellow}Remediation: ${remediation}${colors.reset}`);
  }
}

export async function runDoctor() {
  console.log(`${colors.bright}${colors.magenta}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║               SCIPL Office Android Build Doctor Diagnostic Tool           ║');
  console.log('║            (Read-Only inspection of local build environment)              ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  let totalPass = 0;
  let totalWarning = 0;
  let totalFail = 0;
  let totalNotVerified = 0;

  function record(status) {
    if (status === 'PASS') totalPass++;
    else if (status === 'WARNING') totalWarning++;
    else if (status === 'FAIL') totalFail++;
    else totalNotVerified++;
  }

  // 1. Host & Core Runtime
  header('Host Environment & Core Runtimes');

  const osInfo = `${os.type()} ${os.release()} (${os.arch()})`;
  item('Operating System', 'PASS', osInfo);
  record('PASS');

  const nodeVersion = process.version;
  const nodeMajor = parseInt(nodeVersion.replace('v', '').split('.')[0], 10);
  if (nodeMajor >= 20) {
    item('Node.js Version', 'PASS', `${nodeVersion} (Meets >= 20.x requirement for RN 0.78)`);
    record('PASS');
  } else {
    item('Node.js Version', 'FAIL', `${nodeVersion} (Incompatible with React Native 0.78)`, 'Install Node.js 20.x or 22.x LTS.');
    record('FAIL');
  }

  const npmVersion = execSafe('npm --version');
  if (npmVersion) {
    item('npm Version', 'PASS', `v${npmVersion}`);
    record('PASS');
  } else {
    item('npm Version', 'FAIL', 'npm CLI not accessible from PATH', 'Ensure Node.js and npm are installed in system PATH.');
    record('FAIL');
  }

  // Java & JAVA_HOME
  const javaHome = process.env.JAVA_HOME;
  const javaInfo = getJavaVersionInfo();

  if (javaHome && fs.existsSync(javaHome)) {
    if (javaInfo.isJava17) {
      item('Java & JAVA_HOME', 'PASS', [
        `JAVA_HOME: ${javaHome}`,
        `Runtime: ${javaInfo.version} (JDK 17 LTS - Compatible)`,
      ]);
      record('PASS');
    } else if (javaInfo.found) {
      item(
        'Java & JAVA_HOME',
        'WARNING',
        [
          `JAVA_HOME: ${javaHome}`,
          `Runtime: ${javaInfo.version} (React Native 0.78 targets JDK 17)`,
        ],
        'Configure JAVA_HOME to point to JDK 17.'
      );
      record('WARNING');
    } else {
      item(
        'Java & JAVA_HOME',
        'FAIL',
        [
          `JAVA_HOME: ${javaHome}`,
          `Java executable exited with error code ${javaInfo.exitCode}`,
        ],
        'Install JDK 17 LTS and configure PATH.'
      );
      record('FAIL');
    }
  } else if (javaInfo.found) {
    if (javaInfo.isJava17) {
      item('Java Runtime', 'PASS', [`Runtime: ${javaInfo.version} (JDK 17 LTS - Detected via PATH)`]);
      record('PASS');
    } else {
      item(
        'Java Runtime',
        'WARNING',
        [`Runtime: ${javaInfo.version} (React Native 0.78 targets JDK 17)`],
        'Install JDK 17 LTS.'
      );
      record('WARNING');
    }
  } else {
    item(
      'Java & JAVA_HOME',
      'FAIL',
      `Java executable failed or not found on system PATH (Exit code: ${javaInfo.exitCode})`,
      'Install JDK 17 LTS.'
    );
    record('FAIL');
  }

  // Windows LongPathsEnabled Check
  if (IS_WINDOWS) {
    const longPaths = checkWindowsLongPaths();
    if (longPaths.enabled === true) {
      item('Windows LongPathsEnabled', 'PASS', 'Registry LongPathsEnabled = 1 (Win32 extended path support active)');
      record('PASS');
    } else if (longPaths.enabled === false) {
      item('Windows LongPathsEnabled', 'WARNING', [
        'Registry LongPathsEnabled = 0 (Standard 260-character MAX_PATH limit enforced by Win32)',
        'C++ Fabric/CMake builds can fail when nested object paths exceed 260 chars unless hashed.',
      ], 'Run PowerShell as Admin: New-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force');
      record('WARNING');
    }
  }

  // 2. Android SDK & Native Toolchain
  header('Android SDK & Native Toolchain');

  const sdkInfo = getAndroidSdkInfo();
  if (sdkInfo.sdkPath && fs.existsSync(sdkInfo.sdkPath)) {
    item('Android SDK Location', 'PASS', sdkInfo.sdkPath);
    record('PASS');
  } else {
    item('Android SDK Location', 'FAIL', 'Android SDK directory not found', 'Set ANDROID_HOME environment variable.');
    record('FAIL');
  }

  const adbBin = getAdbPath();
  if (adbBin) {
    const adbVer = execSafe(`"${adbBin}" version`);
    item('Android Debug Bridge (ADB)', 'PASS', [adbBin, adbVer ? adbVer.split(/\r?\n/)[0] : '']);
    record('PASS');

    // Devices check
    const devicesOutput = execSafe(`"${adbBin}" devices -l`);
    const lines = (devicesOutput || '')
      .split(/\r?\n/)
      .slice(1)
      .filter((l) => l.trim() && !l.startsWith('*'));
    if (lines.length > 0) {
      item('Connected Android Devices', 'PASS', lines);
      record('PASS');
    } else {
      item('Connected Android Devices', 'WARNING', 'No physical Android devices or emulators currently detected.', 'Plug in device over USB with USB Debugging enabled.');
      record('WARNING');
    }
  } else {
    item('Android Debug Bridge (ADB)', 'FAIL', 'ADB not found', 'Install Android SDK Platform-Tools.');
    record('FAIL');
  }

  // 3. Metro Bundler Port Check
  header('Metro Bundler & Network');
  const portInfo = checkPortUsage(8081);
  if (portInfo.inUse) {
    item('Port 8081 (Metro)', 'PASS', `Port 8081 is active (PID: ${portInfo.pid}, ${portInfo.processName})`);
    record('PASS');
  } else {
    item('Port 8081 (Metro)', 'WARNING', 'Port 8081 is currently free. Metro is not running.', 'Run "npm start" to start Metro.');
    record('WARNING');
  }

  // Summary
  console.log(`\n${colors.bright}${colors.cyan}=== Diagnostic Summary ===${colors.reset}`);
  console.log(`  Passed:       ${colors.green}${totalPass}${colors.reset}`);
  console.log(`  Warnings:     ${totalWarning > 0 ? colors.yellow + totalWarning : colors.green + '0'}${colors.reset}`);
  console.log(`  Failures:     ${totalFail > 0 ? colors.red + totalFail : colors.green + '0'}${colors.reset}`);

  if (totalFail === 0) {
    console.log(`\n${colors.green}${colors.bright}✓ Environment is healthy and ready for SCIPL Office builds!${colors.reset}\n`);
    return true;
  } else {
    console.log(`\n${colors.red}${colors.bright}✖ Required items need remediation before building.${colors.reset}\n`);
    return false;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDoctor().then((success) => {
    process.exit(success ? 0 : 1);
  });
}
