#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const args = process.argv.slice(2);
const cleanAll = args.includes('--all');
const cleanGradle = cleanAll || args.includes('--gradle');
const cleanCaches = cleanAll || args.includes('--caches') || (!cleanGradle && args.length === 0);

console.log('\n🧹 [SCIPL Clean] Starting cache and build cleanup...\n');

// 1. Clean Metro / Haste Temp Files
if (cleanCaches) {
  try {
    const tmp = os.tmpdir();
    console.log(`Checking temp directory for Metro caches: ${tmp}`);
    const files = fs.readdirSync(tmp);
    let removedCount = 0;
    files.forEach((file) => {
      if (
        file.startsWith('metro-') ||
        file.startsWith('react-') ||
        file.startsWith('haste-map-')
      ) {
        try {
          fs.rmSync(path.join(tmp, file), { recursive: true, force: true });
          removedCount++;
        } catch (_) {}
      }
    });
    console.log(`✔ Removed ${removedCount} temporary Metro cache files.`);
  } catch (err) {
    console.log(`⚠ Note on temp cache cleanup: ${err.message}`);
  }

  // 2. Watchman cache if installed
  try {
    execSync('watchman watch-del-all', { stdio: 'ignore' });
    console.log('✔ Cleared Watchman file watches.');
  } catch (_) {
    // Watchman optional on Windows
  }
}

// 3. Clean Android Gradle Build Directories
if (cleanGradle) {
  const root = path.resolve(__dirname, '..');
  const gradleDirs = [
    path.join(root, 'android', 'build'),
    path.join(root, 'android', 'app', 'build'),
    path.join(root, 'android', '.gradle'),
  ];

  gradleDirs.forEach((dir) => {
    if (fs.existsSync(dir)) {
      try {
        console.log(`Removing Gradle directory: ${dir}`);
        fs.rmSync(dir, { recursive: true, force: true });
        console.log(`✔ Cleared ${path.basename(dir)}`);
      } catch (e) {
        console.log(`⚠ Could not remove ${dir}: ${e.message}`);
      }
    }
  });

  // Run gradlew clean if wrapper exists
  const gradlew = path.join(
    root,
    'android',
    process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'
  );
  if (fs.existsSync(gradlew)) {
    try {
      console.log('Executing Gradle clean...');
      execSync(`${gradlew} clean`, {
        cwd: path.join(root, 'android'),
        stdio: 'inherit',
      });
      console.log('✔ Executed gradlew clean successfully.');
    } catch (e) {
      console.log(`⚠ gradlew clean warning: ${e.message}`);
    }
  }
}

console.log('\n✔ [SCIPL Clean] Completed cleanup successfully.\n');
