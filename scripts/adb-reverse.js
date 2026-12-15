#!/usr/bin/env node
const { execSync } = require('child_process');
const path = require('path');
const loadEnv = require('./load-env');

const rootDir = path.resolve(__dirname, '..');
loadEnv(rootDir, { override: true });

function getPortsToReverse() {
  const ports = new Set([8081]);
  try {
    const apiUrl = loadEnv.validateApiBaseUrl(process.env.API_BASE_URL, false);
    const parsed = new URL(apiUrl);
    if (['localhost', '127.0.0.1'].includes(parsed.hostname.toLowerCase())) {
      const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
      ports.add(port);
    }
  } catch (err) {
    console.log(`⚠ Skipping API port reverse (${err.message})`);
  }
  return Array.from(ports);
}

function runAdbReverse() {
  console.log('\n📲 [SCIPL ADB] Establishing reverse port forwarding for Metro & configured API...\n');

  try {
    const devicesOut = execSync('adb devices', { encoding: 'utf8' });
    const lines = devicesOut
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('List of devices'));

    if (lines.length === 0) {
      console.log('⚠ No active Android devices found. Connect phone/tablet via USB with debugging enabled.');
      process.exit(0);
    }

    const ports = getPortsToReverse();
    for (const port of ports) {
      execSync(`adb reverse tcp:${port} tcp:${port}`);
      console.log(`✔ Successfully forwarded: adb reverse tcp:${port} tcp:${port}`);
    }
    console.log(`  Your physical device/emulator can now reach ports ${ports.join(', ')} over USB.\n`);
  } catch (err) {
    console.log(`✖ ADB reverse error: ${err.message}`);
  }
}

if (require.main === module) {
  runAdbReverse();
}

module.exports = { getPortsToReverse, runAdbReverse };
