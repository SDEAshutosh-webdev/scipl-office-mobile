import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  ANDROID_DIR,
  GRADLE_WRAPPER_PATH,
  IS_WINDOWS,
  createDiagnosticLog,
  extractFirstActionableError,
  getAndroidSdkInfo,
  execSafe,
  execCommand,
  getJavaVersionInfo,
  colors,
} from './common.mjs';

const EXPECTED_APK_REL = path.join('android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const EXPECTED_APK_ABS = path.join(REPO_ROOT, EXPECTED_APK_REL);

export async function runBuildApk(options = {}) {
  const extraArgs = options.gradleArgs || process.argv.slice(2);

  console.log(`${colors.bright}${colors.cyan}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                 SCIPL Office Android Debug APK Builder                    ║');
  console.log('║               (CLI APK build without emulator requirement)                ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  // Step 1: Validate essential prerequisites
  console.log(`${colors.bright}1. Validating build prerequisites...${colors.reset}`);

  if (!fs.existsSync(GRADLE_WRAPPER_PATH)) {
    console.error(`${colors.red}FAIL: Gradle wrapper not found at ${GRADLE_WRAPPER_PATH}${colors.reset}`);
    return { success: false, exitCode: 1 };
  }

  const javaInfo = getJavaVersionInfo();
  if (!javaInfo.found) {
    console.error(`${colors.red}FAIL: Java executable not found on PATH or failed (exit code ${javaInfo.exitCode}). JDK 17 is required.${colors.reset}`);
    return { success: false, exitCode: 1 };
  }
  if (!javaInfo.isJava17) {
    console.warn(`${colors.yellow}[WARNING] Java runtime ${javaInfo.version} detected. JDK 17 LTS is recommended.${colors.reset}`);
  }

  const sdkInfo = getAndroidSdkInfo();
  if (!sdkInfo.sdkPath || !fs.existsSync(sdkInfo.sdkPath)) {
    console.error(`${colors.red}FAIL: Android SDK not found. Set ANDROID_HOME or install SDK.${colors.reset}`);
    return { success: false, exitCode: 1 };
  }

  // Pre-check for CMAKE_OBJECT_PATH_MAX misconfiguration
  const appBuildGradle = path.join(ANDROID_DIR, 'app', 'build.gradle');
  if (fs.existsSync(appBuildGradle)) {
    const bgContent = fs.readFileSync(appBuildGradle, 'utf8');
    if (bgContent.includes('CMAKE_OBJECT_PATH_MAX=180')) {
      console.warn(`\n${colors.yellow}[WARNING] Detected "-DCMAKE_OBJECT_PATH_MAX=180" in android/app/build.gradle.`);
      console.warn(`This is known to cause CMake/Ninja path truncation failures on Windows.`);
      console.warn(`Run "npm run android:recover" to safely fix this configuration.${colors.reset}\n`);
    }
  }

  console.log(`   ${colors.green}✓ Gradle wrapper:${colors.reset} ${GRADLE_WRAPPER_PATH}`);
  console.log(`   ${colors.green}✓ Java Runtime:${colors.reset}   ${javaInfo.version} (${javaInfo.rawOutput.split(/\r?\n/)[0]})`);
  console.log(`   ${colors.green}✓ Android SDK:${colors.reset}    ${sdkInfo.sdkPath}`);

  // Step 2: Initialize diagnostics log file
  const { fullPath: logPath, lastPath: lastLogPath } = createDiagnosticLog('build');
  const logStream = fs.createWriteStream(logPath, { flags: 'a', encoding: 'utf8' });
  console.log(`   ${colors.green}✓ Diagnostic log:${colors.reset} ${logPath}`);

  // Step 3: Execute Gradle assembleDebug
  console.log(`\n${colors.bright}2. Executing Gradle assembleDebug...${colors.reset}`);
  const gradleArgs = ['assembleDebug', '--no-configuration-cache', ...extraArgs];
  const displayCommand = `${IS_WINDOWS ? GRADLE_WRAPPER_PATH : './gradlew'} ${gradleArgs.join(' ')}`;
  console.log(`   Command: ${colors.dim}${displayCommand}${colors.reset}\n`);

  const startTime = Date.now();
  let fullOutputBuffer = '';

  const spawnCmd = IS_WINDOWS ? 'cmd.exe' : './gradlew';
  const spawnArgs = IS_WINDOWS
    ? ['/d', '/c', GRADLE_WRAPPER_PATH, ...gradleArgs]
    : gradleArgs;

  const exitCode = await new Promise((resolve) => {
    const proc = spawn(spawnCmd, spawnArgs, {
      cwd: ANDROID_DIR,
      stdio: ['inherit', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ANDROID_HOME: sdkInfo.sdkPath,
        ANDROID_SDK_ROOT: sdkInfo.sdkPath,
      },
      shell: false,
    });

    proc.stdout.on('data', (data) => {
      const str = data.toString();
      process.stdout.write(str);
      logStream.write(str);
      fullOutputBuffer += str;
    });

    proc.stderr.on('data', (data) => {
      const str = data.toString();
      process.stderr.write(str);
      logStream.write(str);
      fullOutputBuffer += str;
    });

    proc.on('error', (err) => {
      const errStr = `\nFailed to start Gradle process: ${err.message}\n`;
      process.stderr.write(errStr);
      logStream.write(errStr);
      fullOutputBuffer += errStr;
      resolve(1);
    });

    proc.on('close', (code) => {
      resolve(code ?? 1);
    });
  });

  logStream.end();
  // Copy to last_build.log for convenient access
  try {
    fs.copyFileSync(logPath, lastLogPath);
  } catch (e) {}

  const durationSec = Math.round((Date.now() - startTime) / 1000);

  // Step 4: Verify APK output and report
  console.log(`\n${colors.bright}${colors.cyan}=== Build Result Summary ===${colors.reset}`);
  console.log(`  Duration:     ${durationSec}s`);
  console.log(`  Exit Code:    ${exitCode === 0 ? colors.green + '0 (Success)' : colors.red + exitCode + ' (Failed)'}${colors.reset}`);
  console.log(`  Log File:     ${colors.dim}${logPath}${colors.reset}`);

  if (exitCode === 0) {
    if (fs.existsSync(EXPECTED_APK_ABS)) {
      const stats = fs.statSync(EXPECTED_APK_ABS);
      const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
      console.log(`  APK Status:   ${colors.green}${colors.bright}VERIFIED & READY${colors.reset}`);
      console.log(`  APK Location: ${colors.green}${EXPECTED_APK_ABS}${colors.reset}`);
      console.log(`  APK Size:     ${sizeMb} MB (${stats.size.toLocaleString()} bytes)`);
      console.log(`\n${colors.green}${colors.bright}✓ Debug APK successfully built and verified!${colors.reset}\n`);
      return { success: true, exitCode: 0, apkPath: EXPECTED_APK_ABS, sizeMb };
    } else {
      console.log(`  APK Status:   ${colors.red}${colors.bright}MISSING FILE${colors.reset}`);
      console.log(`\n${colors.red}Gradle reported exit code 0, but app-debug.apk was NOT found at expected location:`);
      console.log(`  ${EXPECTED_APK_ABS}${colors.reset}\n`);
      return { success: false, exitCode: 1 };
    }
  } else {
    const errorDetails = extractFirstActionableError(fullOutputBuffer);
    console.log(`  Failed Task:  ${colors.red}${errorDetails.failedTask}${colors.reset}`);
    console.log(`  Error Detail: ${colors.yellow}${errorDetails.primaryError}${colors.reset}`);
    console.log(`\n${colors.red}${colors.bright}BUILD FAILED. Inspect ${logPath} or run "npm run android:recover" for automated recovery.${colors.reset}\n`);
    return { success: false, exitCode, failedTask: errorDetails.failedTask, error: errorDetails.primaryError };
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runBuildApk().then((result) => {
    process.exit(result.exitCode);
  });
}
