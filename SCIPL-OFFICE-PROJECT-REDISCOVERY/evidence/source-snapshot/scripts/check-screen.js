const fs = require('fs');
const { execSync } = require('child_process');

try {
  execSync('adb pull /sdcard/window_dump.xml device_dump.xml');
  const xml = fs.readFileSync('device_dump.xml', 'utf8');
  const regex = /text="([^"]+)"/g;
  let match;
  const texts = [];
  while ((match = regex.exec(xml)) !== null) {
    if (match[1].trim()) {
      texts.push(match[1]);
    }
  }
  console.log('UI Texts count:', texts.length);
  console.log('UI Texts sample:');
  texts.slice(0, 20).forEach((t, i) => console.log(`${i}: ${t}`));
  fs.unlinkSync('device_dump.xml');
} catch (e) {
  console.error(e.message);
}
