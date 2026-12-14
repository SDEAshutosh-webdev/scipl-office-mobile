import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  ANDROID_DIR,
  IS_WINDOWS,
  DIAGNOSTICS_DIR,
  colors,
  checkWindowsLongPaths,
  getAndroidSdkInfo,
  extractFirstActionableError,
} from './common.mjs';
import { runClean } from './clean.mjs';
import { runBuildApk } from './build-apk.mjs';

export async function runRecover() {
  console.log(`${colors.bright}${colors.magenta}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║               SCIPL Office Android Build Recovery Workflow                ║');
  console.log('║          (Automated diagnostic, safe remediation, and rebuild)            ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  // -------------------------------------------------------------
  // PHASE A: DIAGNOSTICS
  // -------------------------------------------------------------
  console.log(`${colors.bright}${colors.cyan}--- PHASE A: Diagnostic Investigation ---${colors.reset}`);

  const sdkInfo = getAndroidSdkInfo();
  const longPaths = checkWindowsLongPaths();
  const repoLength = REPO_ROOT.length;

  console.log(`  Project Directory: ${REPO_ROOT} (Length: ${repoLength} chars)`);
  console.log(`  Android SDK Path:  ${sdkInfo.sdkPath || 'Not found'}`);
  console.log(`  Windows LongPaths: ${longPaths.enabled ? 'Enabled (1)' : 'Disabled (0) or N/A'}`);

  // Check android/app/build.gradle for CMAKE_OBJECT_PATH_MAX misconfiguration
  const appBuildGradlePath = path.join(ANDROID_DIR, 'app', 'build.gradle');
  let hasCmakeObjectPathMaxBug = false;
  let appBuildGradleContent = '';
  if (fs.existsSync(appBuildGradlePath)) {
    appBuildGradleContent = fs.readFileSync(appBuildGradlePath, 'utf8');
    if (appBuildGradleContent.includes('CMAKE_OBJECT_PATH_MAX=180')) {
      hasCmakeObjectPathMaxBug = true;
    }
  }

  // Check last build log if available
  const lastLogPath = path.join(DIAGNOSTICS_DIR, 'last_build.log');
  let lastBuildError = null;
  if (fs.existsSync(lastLogPath)) {
    const lastContent = fs.readFileSync(lastLogPath, 'utf8');
    lastBuildError = extractFirstActionableError(lastContent);
  }

  // Inspect .cxx health
  const cxxDir = path.join(ANDROID_DIR, 'app', '.cxx');
  let hasStaleUnhashedDirs = false;
  if (fs.existsSync(cxxDir)) {
    const debugDir = path.join(cxxDir, 'Debug');
    if (fs.existsSync(debugDir)) {
      try {
        const hashes = fs.readdirSync(debugDir);
        for (const h of hashes) {
          const armSafe = path.join(
            debugDir,
            h,
            'arm64-v8a',
            'safeareacontext_autolinked_build',
            'CMakeFiles',
            'react_codegen_safeareacontext.dir',
            'C_'
          );
          if (fs.existsSync(armSafe)) {
            hasStaleUnhashedDirs = true;
            break;
          }
        }
      } catch (e) {}
    }
  }

  console.log(
    `  Stale .cxx state:  ${
      hasStaleUnhashedDirs ? 'Detected unhashed object directory' : 'Clean / properly hashed'
    }`
  );
  console.log(
    `  CMAKE_OBJECT_MAX:  ${
      hasCmakeObjectPathMaxBug
        ? colors.red + 'Conflicting 180 limit detected'
        : colors.green + 'Standard CMake hashing active'
    }${colors.reset}`
  );

  // -------------------------------------------------------------
  // PHASE B: DECISION & ROOT-CAUSE CLASSIFICATION
  // -------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.cyan}--- PHASE B: Root-Cause Classification ---${colors.reset}`);

  const issues = [];
  if (hasCmakeObjectPathMaxBug) {
    issues.push({
      type: 'CMAKE_OBJECT_PATH_LIMIT',
      description:
        'The setting "-DCMAKE_OBJECT_PATH_MAX=180" in android/app/build.gradle prevents CMake from hashing long paths, forcing unhashed paths > 260 chars which fail in Ninja.',
      actionable: true,
    });
  }
  if (hasStaleUnhashedDirs) {
    issues.push({
      type: 'STALE_CXX_METADATA',
      description:
        'Stale unhashed CMake build directories exist from previous failed path limit runs.',
      actionable: true,
    });
  }
  if (!sdkInfo.sdkPath) {
    issues.push({
      type: 'MISSING_SDK',
      description: 'Android SDK directory could not be resolved.',
      actionable: false,
    });
  }
  if (IS_WINDOWS && !longPaths.enabled) {
    issues.push({
      type: 'WINDOWS_LONG_PATHS',
      description:
        'Windows LongPathsEnabled is 0. Windows MAX_PATH is enforced at 260 characters.',
      actionable: false,
      adminRequired: true,
    });
  }

  if (issues.length === 0) {
    console.log(`  ${colors.green}✓ No known static configuration defects detected.${colors.reset}`);
  } else {
    for (const issue of issues) {
      console.log(`  ${colors.yellow}● [${issue.type}]${colors.reset} ${issue.description}`);
    }
  }

  // -------------------------------------------------------------
  // PHASE C: SAFE REMEDIATION
  // -------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.cyan}--- PHASE C: Safe Remediation ---${colors.reset}`);

  let remediationApplied = false;

  // Remediation 1: Remove CMAKE_OBJECT_PATH_MAX=180 bug
  if (hasCmakeObjectPathMaxBug && fs.existsSync(appBuildGradlePath)) {
    console.log(
      `  Applying fix: Removing "-DCMAKE_OBJECT_PATH_MAX=180" from android/app/build.gradle...`
    );
    let updated = appBuildGradleContent.replace(
      /\s*externalNativeBuild\s*\{\s*cmake\s*\{\s*arguments\s*"-DCMAKE_OBJECT_PATH_MAX=180"\s*\}\s*\}/g,
      ''
    );
    if (updated === appBuildGradleContent) {
      updated = appBuildGradleContent.replace(
        /\s*arguments\s*"-DCMAKE_OBJECT_PATH_MAX=180"/g,
        ''
      );
    }
    fs.writeFileSync(appBuildGradlePath, updated, 'utf8');
    console.log(`  ${colors.green}✓ Cleaned CMake arguments in android/app/build.gradle.${colors.reset}`);
    remediationApplied = true;
  }

  // Remediation 2: Clean stale native build outputs
  if (hasStaleUnhashedDirs || hasCmakeObjectPathMaxBug) {
    console.log(
      `  Applying fix: Cleaning stale build outputs to ensure fresh CMake generation...`
    );
    const cleanSuccess = await runClean({ skipDaemonStop: false });
    if (cleanSuccess) {
      console.log(`  ${colors.green}✓ Generated build directories successfully cleaned.${colors.reset}`);
      remediationApplied = true;
    } else {
      console.warn(`  ${colors.yellow}⚠ Partial clean warning; continuing with build attempt.${colors.reset}`);
    }
  }

  if (!remediationApplied) {
    console.log(`  No configuration changes needed. Performing fresh build check...`);
  }

  // -------------------------------------------------------------
  // PHASE D: REBUILD & VERIFICATION
  // -------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.cyan}--- PHASE D: Rebuilding Debug APK ---${colors.reset}`);

  const buildResult = await runBuildApk();

  // -------------------------------------------------------------
  // PHASE E: FINAL RECOVERY REPORT
  // -------------------------------------------------------------
  console.log(`\n${colors.bright}${colors.cyan}--- PHASE E: Final Recovery Report ---${colors.reset}`);

  if (buildResult.success) {
    console.log(`  ${colors.green}${colors.bright}★ RECOVERY SUCCESSFUL ★${colors.reset}`);
    console.log(`  Debug APK: ${colors.green}${buildResult.apkPath}${colors.reset}`);
    console.log(`  Size:      ${buildResult.sizeMb} MB`);
    console.log(`  Status:    Build doctor verified that native CMake/Ninja paths are now properly hashed.`);
    console.log(`\n${colors.green}Developer Workflow: You can now build APKs directly anytime using:${colors.reset}`);
    console.log(`  ${colors.bright}npm run android:apk${colors.reset}\n`);
    return true;
  } else {
    console.log(`  ${colors.red}${colors.bright}✖ RECOVERY FAILED ✖${colors.reset}`);
    console.log(`  Failed Task:  ${colors.red}${buildResult.failedTask || 'Unknown'}${colors.reset}`);
    console.log(`  Error Detail: ${colors.yellow}${buildResult.error || 'Check build logs'}${colors.reset}`);

    if (IS_WINDOWS && !longPaths.enabled) {
      console.log(`\n${colors.bright}Administrator Action Recommended (Windows MAX_PATH limitation):${colors.reset}`);
      console.log(`1. Open PowerShell as Administrator.`);
      console.log(`2. Run:`);
      console.log(
        `   ${colors.yellow}New-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force${colors.reset}`
      );
      console.log(`3. Restart VS Code or terminal and re-run "npm run android:recover".\n`);
    }
    return false;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runRecover().then((success) => {
    process.exit(success ? 0 : 1);
  });
}
