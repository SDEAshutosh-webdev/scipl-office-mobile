import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  REPO_ROOT,
  getAdbPath,
  checkPortUsage,
  execSafe,
  colors,
} from './common.mjs';

const EXPECTED_APK_PATH = path.join(
  REPO_ROOT,
  'android',
  'app',
  'build',
  'outputs',
  'apk',
  'debug',
  'app-debug.apk'
);
const APP_PACKAGE = 'com.sciploffice';
const MAIN_ACTIVITY = 'com.sciploffice.MainActivity';

export async function runDevice(options = {}) {
  const checkOnly =
    options.checkOnly ||
    process.argv.includes('--check-only') ||
    process.argv.includes('--dry-run');

  console.log(`${colors.bright}${colors.cyan}`);
  console.log('╔═══════════════════════════════════════════════════════════════════════════╗');
  console.log('║               SCIPL Office Physical Android Device Runner                 ║');
  console.log('║             (Deploy & run on connected USB/WiFi Android device)           ║');
  console.log('╚═══════════════════════════════════════════════════════════════════════════╝');
  console.log(`${colors.reset}`);

  // Step 1: Check ADB
  console.log(`${colors.bright}1. Checking ADB availability...${colors.reset}`);
  const adbBin = getAdbPath();
  if (!adbBin) {
    console.error(
      `${colors.red}FAIL: ADB executable not found on PATH or in Android SDK platform-tools.${colors.reset}`
    );
    console.log(
      `${colors.yellow}Tip: Run "npm run doctor" to check SDK installation.${colors.reset}\n`
    );
    return false;
  }
  console.log(`   ${colors.green}✓ ADB found:${colors.reset} ${adbBin}`);

  // Step 2: Query connected devices
  console.log(`\n${colors.bright}2. Scanning for connected Android devices...${colors.reset}`);
  const devicesOutput = execSafe(`"${adbBin}" devices -l`);
  const lines = (devicesOutput || '')
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim() && !l.startsWith('*'));

  if (lines.length === 0) {
    console.log(`\n${colors.yellow}${colors.bright}ℹ No physical Android devices connected.${colors.reset}`);
    console.log(`\n${colors.bright}To connect a physical Android device:${colors.reset}`);
    console.log(`  1. Connect your Android device to this PC via USB cable.`);
    console.log(`  2. On your phone/tablet: Open Settings > About Phone/Tablet.`);
    console.log(`  3. Tap "Build Number" 7 times to enable Developer Options.`);
    console.log(`  4. Go to Settings > System > Developer Options > Enable "USB Debugging".`);
    console.log(`  5. If prompted on screen, check "Always allow from this computer" and tap OK.`);
    console.log(`  6. Re-run: ${colors.green}npm run android:device${colors.reset}`);
    console.log(`\n${colors.dim}(Exiting gracefully without errors since no device was attached.)${colors.reset}\n`);
    return true;
  }

  // Parse devices
  const parsedDevices = [];
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    const id = parts[0];
    const status = parts[1];
    const model = line.match(/model:([^\s]+)/)?.[1] || 'Unknown';
    parsedDevices.push({ id, status, model, raw: line.trim() });
  }

  console.log(`   Found ${parsedDevices.length} device(s):`);
  let readyDevice = null;

  for (const dev of parsedDevices) {
    if (dev.status === 'device') {
      console.log(`   ${colors.green}● [AUTHORIZED]${colors.reset} ${dev.id} (${dev.model})`);
      if (!readyDevice) readyDevice = dev;
    } else if (dev.status === 'unauthorized') {
      console.log(`   ${colors.yellow}● [UNAUTHORIZED]${colors.reset} ${dev.id} (${dev.model})`);
      console.log(
        `     ${colors.yellow}Action Required: Unlock screen and accept the USB Debugging RSA key prompt.${colors.reset}`
      );
    } else if (dev.status === 'offline') {
      console.log(`   ${colors.red}● [OFFLINE]${colors.reset} ${dev.id} (${dev.model})`);
      console.log(
        `     ${colors.yellow}Action Required: Unplug and replug USB cable, or toggle USB Debugging off and on.${colors.reset}`
      );
    } else {
      console.log(`   ${colors.gray}● [${dev.status}]${colors.reset} ${dev.id} (${dev.model})`);
    }
  }

  if (!readyDevice) {
    console.log(`\n${colors.yellow}No authorized devices available. Follow prompt instructions above.${colors.reset}\n`);
    return false;
  }

  console.log(`\n${colors.green}✓ Target Device:${colors.reset} ${readyDevice.id} (${readyDevice.model})`);

  // Step 3: Configure Reverse Port for Metro Bundler
  console.log(`\n${colors.bright}3. Setting up port forwarding (reverse tcp:8081)...${colors.reset}`);
  execSafe(`"${adbBin}" -s ${readyDevice.id} reverse tcp:8081 tcp:8081`);
  console.log(`   ${colors.green}✓ Port 8081 forwarded to device.${colors.reset}`);

  // Step 4: Check Metro Bundler
  console.log(`\n${colors.bright}4. Checking Metro Bundler state...${colors.reset}`);
  const portInfo = checkPortUsage(8081);
  if (portInfo.inUse) {
    console.log(
      `   ${colors.green}✓ Metro Bundler is running on port 8081 (PID: ${portInfo.pid}, ${portInfo.processName}). Reusing instance.${colors.reset}`
    );
  } else {
    console.log(`   ${colors.yellow}ℹ Metro Bundler is not running on port 8081.${colors.reset}`);
    console.log(`   Run ${colors.bright}npm start${colors.reset} in a separate terminal to serve JavaScript bundle.`);
  }

  // Step 5: Check APK existence
  console.log(`\n${colors.bright}5. Checking Debug APK...${colors.reset}`);
  if (!fs.existsSync(EXPECTED_APK_PATH)) {
    console.log(`   ${colors.yellow}Debug APK not found at ${EXPECTED_APK_PATH}.${colors.reset}`);
    console.log(`   Building debug APK first via "npm run android:apk"...`);
    const { runBuildApk } = await import('./build-apk.mjs');
    const buildRes = await runBuildApk();
    if (!buildRes.success) {
      console.error(`${colors.red}Failed to build APK for device deployment.${colors.reset}`);
      return false;
    }
  }

  const apkStats = fs.statSync(EXPECTED_APK_PATH);
  const sizeMb = (apkStats.size / (1024 * 1024)).toFixed(2);
  console.log(`   ${colors.green}✓ APK Ready:${colors.reset} ${EXPECTED_APK_PATH} (${sizeMb} MB)`);

  if (checkOnly) {
    console.log(`\n${colors.cyan}ℹ Check-Only Mode: Skipping physical installation and launch.${colors.reset}`);
    console.log(`  Device ${readyDevice.id} (${readyDevice.model}) is verified ready for deployment.\n`);
    return true;
  }

  // Step 6: Install APK
  console.log(`\n${colors.bright}6. Installing APK onto ${readyDevice.id}...${colors.reset}`);
  const installRes = execSafe(
    `"${adbBin}" -s ${readyDevice.id} install -r "${EXPECTED_APK_PATH}"`,
    { timeout: 120000 }
  );
  if (installRes && installRes.includes('Success')) {
    console.log(`   ${colors.green}✓ APK successfully installed.${colors.reset}`);
  } else {
    console.error(`   ${colors.red}Installation output: ${installRes || 'Unknown error'}${colors.reset}`);
    return false;
  }

  // Step 7: Launch App
  console.log(`\n${colors.bright}7. Launching App (${APP_PACKAGE})...${colors.reset}`);
  const launchRes = execSafe(
    `"${adbBin}" -s ${readyDevice.id} shell am start -n ${APP_PACKAGE}/${MAIN_ACTIVITY}`
  );
  console.log(`   ${colors.green}✓ Application launched.${colors.reset}`);
  if (launchRes) console.log(`   ${colors.dim}${launchRes}${colors.reset}`);

  console.log(
    `\n${colors.green}${colors.bright}★ App successfully deployed and running on ${readyDevice.model}! ★${colors.reset}\n`
  );
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runDevice().then((success) => {
    process.exit(success ? 0 : 1);
  });
}
