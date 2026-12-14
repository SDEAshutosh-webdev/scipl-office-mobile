#!/usr/bin/env node
const { execSync } = require('child_process');

console.log('\n📲 [SCIPL ADB] Establishing reverse port forwarding for Metro...\n');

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

  // Reverse port 8081 for Metro bundler
  execSync('adb reverse tcp:8081 tcp:8081');
  console.log('✔ Successfully forwarded: adb reverse tcp:8081 tcp:8081');
  console.log('  Your physical device/emulator can now load bundles from localhost:8081 directly over USB.\n');
} catch (err) {
  console.log(`✖ ADB reverse error: ${err.message}`);
}
