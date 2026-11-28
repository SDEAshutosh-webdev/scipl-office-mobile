import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DIAGNOSTICS_DIR,
  getAdbPath,
  execSafe,
  colors,
} from './common.mjs';

export async function runLogs() {
  const args = process.argv.slice(2);
  const showBuildLogs = args.includes('--build') || (!args.includes('--device') && !hasConnectedDevice());
  const showDeviceLogs = args.includes('--device') || (!args.includes('--build') && hasConnectedDevice());

  console.log(`${colors.bright}${colors.cyan}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║               SCIPL Office Android Diagnostic & Log Inspector             ║');
  console.log('║             (View build diagnostics or stream live device logs)           ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  if (showDeviceLogs && hasConnectedDevice()) {
    return streamDeviceLogs();
  }

  // Display build diagnostics
  displayBuildLogs(args);
}

function hasConnectedDevice() {
  const adbBin = getAdbPath();
  if (!adbBin) return false;
  const out = execSafe(`"${adbBin}" devices`);
  if (!out) return false;
  const lines = out
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim() && !l.startsWith('*'));
  return lines.some(
    (l) => l.includes('device') && !l.includes('offline') && !l.includes('unauthorized')
  );
}

function displayBuildLogs(args) {
  console.log(`${colors.bright}--- Android Build Diagnostics ---${colors.reset}`);

  if (!fs.existsSync(DIAGNOSTICS_DIR)) {
    console.log(
      `${colors.yellow}No build diagnostics directory found (${DIAGNOSTICS_DIR}).${colors.reset}`
    );
    console.log(`Run "npm run android:apk" to generate fresh build diagnostics.\n`);
    return;
  }

  const lastBuildLog = path.join(DIAGNOSTICS_DIR, 'last_build.log');
  const allLogs = fs
    .readdirSync(DIAGNOSTICS_DIR)
    .filter((f) => f.endsWith('.log'))
    .map((f) => ({
      name: f,
      path: path.join(DIAGNOSTICS_DIR, f),
      time: fs.statSync(path.join(DIAGNOSTICS_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.time - a.time);

  console.log(`Diagnostic folder: ${colors.dim}${DIAGNOSTICS_DIR}${colors.reset}`);
  console.log(`Total build logs captured: ${allLogs.length}\n`);

  if (!fs.existsSync(lastBuildLog) && allLogs.length === 0) {
    console.log(`${colors.yellow}No build log files recorded yet.${colors.reset}\n`);
    return;
  }

  const targetLog = fs.existsSync(lastBuildLog) ? lastBuildLog : allLogs[0].path;
  const stats = fs.statSync(targetLog);
  const content = fs.readFileSync(targetLog, 'utf8');
  const lines = content.split(/\r?\n/);

  console.log(
    `${colors.bright}Most Recent Build Log:${colors.reset} ${path.basename(targetLog)}`
  );
  console.log(
    `Modified: ${new Date(stats.mtime).toLocaleString()} | Size: ${(
      stats.size / 1024
    ).toFixed(1)} KB | Lines: ${lines.length}\n`
  );

  // Tail count
  let tailCount = 40;
  const tailArgIdx = args.indexOf('--tail');
  if (tailArgIdx !== -1 && args[tailArgIdx + 1]) {
    tailCount = parseInt(args[tailArgIdx + 1], 10) || 40;
  }

  const recentLines = lines.slice(-tailCount);
  console.log(`${colors.dim}--- Last ${recentLines.length} lines ---${colors.reset}`);
  for (const line of recentLines) {
    if (
      line.includes('FAILED') ||
      line.includes('error:') ||
      line.includes('CMake Error') ||
      line.includes('ninja: error:')
    ) {
      console.log(`${colors.red}${line}${colors.reset}`);
    } else if (line.includes('WARNING') || line.includes('Warning:')) {
      console.log(`${colors.yellow}${line}${colors.reset}`);
    } else if (line.includes('BUILD SUCCESSFUL')) {
      console.log(`${colors.green}${colors.bright}${line}${colors.reset}`);
    } else {
      console.log(line);
    }
  }
  console.log(`${colors.dim}--- End of recent output ---${colors.reset}\n`);
  console.log(`Full log available at: ${colors.cyan}${targetLog}${colors.reset}`);
  console.log(`Tip: To stream device runtime logs when a phone/tablet is connected, run:`);
  console.log(`  ${colors.bright}npm run android:logs -- --device${colors.reset}\n`);
}

function streamDeviceLogs() {
  const adbBin = getAdbPath();
  console.log(
    `${colors.bright}Streaming live React Native & Android logs from connected device...${colors.reset}`
  );
  console.log(
    `${colors.dim}Filtering for: ReactNativeJS, AndroidRuntime, SCIPLOffice${colors.reset}\n`
  );

  const proc = spawn(
    adbBin,
    ['logcat', '-v', 'color', '-s', 'ReactNativeJS:V', 'AndroidRuntime:E', 'SCIPLOffice:V'],
    {
      stdio: 'inherit',
      shell: false,
    }
  );

  proc.on('error', (err) => {
    console.error(`${colors.red}Failed to start adb logcat:${colors.reset}`, err.message);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runLogs();
}
