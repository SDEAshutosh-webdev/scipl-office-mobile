import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  ANDROID_DIR,
  GRADLE_WRAPPER_PATH,
  PERMITTED_CLEAN_TARGETS,
  safeCleanDirectory,
  execSafe,
  colors,
} from './common.mjs';

export async function runClean(options = {}) {
  const dryRun = options.dryRun || process.argv.includes('--dry-run');
  const skipDaemonStop = options.skipDaemonStop || process.argv.includes('--no-stop-daemon');

  console.log(`${colors.bright}${colors.cyan}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║                 SCIPL Office Android Build Cleaner                        ║');
  console.log('║               (Safe removal of generated build artifacts)                 ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  console.log(`Repository Root: ${colors.dim}${REPO_ROOT}${colors.reset}`);
  console.log(`Android Root:    ${colors.dim}${ANDROID_DIR}${colors.reset}`);
  if (dryRun) {
    console.log(`${colors.yellow}MODE: Dry Run (No files will be deleted)${colors.reset}`);
  }

  // Step 1: Stop Gradle daemon to release Windows file locks
  if (!skipDaemonStop && fs.existsSync(GRADLE_WRAPPER_PATH)) {
    console.log(`\n${colors.bright}1. Stopping Gradle Daemon to release file handles...${colors.reset}`);
    const stopRes = execSafe(`"${GRADLE_WRAPPER_PATH}" --stop`, { cwd: ANDROID_DIR });
    if (stopRes) {
      console.log(`   ${colors.gray}${stopRes.split(/\r?\n/)[0]}${colors.reset}`);
    }
    console.log(`   ${colors.green}✓ Gradle daemons stopped.${colors.reset}`);
  }

  // Step 2: Identify existing target directories
  console.log(`\n${colors.bright}2. Scanning approved generated build directories...${colors.reset}`);
  const targetsToClean = [];
  for (const rel of PERMITTED_CLEAN_TARGETS) {
    const absPath = path.resolve(REPO_ROOT, rel);
    const exists = fs.existsSync(absPath);
    console.log(`   ${exists ? colors.yellow + '● Found:' : colors.gray + '○ Not present:'} ${rel}${colors.reset}`);
    if (exists) {
      targetsToClean.push(rel);
    }
  }

  if (targetsToClean.length === 0) {
    console.log(`\n${colors.green}${colors.bright}✓ Clean complete: No generated build artifacts to delete.${colors.reset}\n`);
    return true;
  }

  if (dryRun) {
    console.log(`\n${colors.yellow}Dry run complete: ${targetsToClean.length} target(s) would be deleted.${colors.reset}\n`);
    return true;
  }

  // Step 3: Delete each approved target safely
  console.log(`\n${colors.bright}3. Removing approved generated build directories...${colors.reset}`);
  let successCount = 0;
  let failCount = 0;
  const errors = [];

  for (const rel of targetsToClean) {
    process.stdout.write(`   Cleaning ${colors.bright}${rel}${colors.reset}... `);
    try {
      const result = safeCleanDirectory(rel);
      if (result.removed && !result.exists) {
        console.log(`${colors.green}DELETED${colors.reset}`);
        successCount++;
      } else if (result.error) {
        console.log(`${colors.red}FAILED${colors.reset} (${result.error})`);
        failCount++;
        errors.push({ target: rel, error: result.error });
      } else {
        console.log(`${colors.red}FAILED (Directory still exists)${colors.reset}`);
        failCount++;
        errors.push({ target: rel, error: 'Directory still exists after deletion attempt' });
      }
    } catch (err) {
      console.log(`${colors.red}ERROR${colors.reset} (${err.message})`);
      failCount++;
      errors.push({ target: rel, error: err.message });
    }
  }

  // Step 4: Verification and Summary
  console.log(`\n${colors.bright}${colors.cyan}=== Cleanup Summary ===${colors.reset}`);
  console.log(`  Directories Deleted: ${colors.green}${successCount}${colors.reset}`);
  console.log(`  Failures:            ${failCount > 0 ? colors.red + failCount : colors.green + '0'}${colors.reset}`);

  if (failCount > 0) {
    console.log(`\n${colors.red}${colors.bright}PARTIAL CLEANUP FAILURE:${colors.reset}`);
    for (const e of errors) {
      console.log(`  - ${colors.yellow}${e.target}${colors.reset}: ${e.error}`);
    }
    console.log(`\n${colors.yellow}Tip: A process (e.g. Java, Metro, VS Code) may have an active lock on Windows.`);
    console.log(`Run "npm run doctor" to check running processes.${colors.reset}\n`);
    return false;
  } else {
    console.log(`\n${colors.green}${colors.bright}✓ All selected generated Android build directories successfully removed.${colors.reset}\n`);
    return true;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runClean().then((success) => {
    process.exit(success ? 0 : 1);
  });
}
