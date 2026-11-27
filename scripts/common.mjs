import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, '..');
export const ANDROID_DIR = path.join(REPO_ROOT, 'android');
export const IS_WINDOWS = process.platform === 'win32';
export const GRADLE_WRAPPER_PATH = path.join(
  ANDROID_DIR,
  IS_WINDOWS ? 'gradlew.bat' : 'gradlew'
);
export const DIAGNOSTICS_DIR = path.join(REPO_ROOT, 'diagnostics');

export const PERMITTED_CLEAN_TARGETS = [
  path.join('android', 'build'),
  path.join('android', 'app', 'build'),
  path.join('android', '.gradle'),
  path.join('android', '.kotlin'),
  path.join('android', 'app', '.cxx'),
];

export const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
};

export function execSafe(cmd, options = {}) {
  try {
    return execSync(cmd, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 30000,
      ...options,
    }).trim();
  } catch (err) {
    if (err.stdout) {
      return err.stdout.toString().trim();
    }
    return '';
  }
}

export function getAndroidSdkInfo() {
  const envSdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (envSdk && fs.existsSync(envSdk)) {
    return {
      sdkPath: envSdk,
      platformTools: path.join(envSdk, 'platform-tools'),
    };
  }

  // Windows standard default path
  const winDefault = path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
  if (fs.existsSync(winDefault)) {
    return {
      sdkPath: winDefault,
      platformTools: path.join(winDefault, 'platform-tools'),
    };
  }

  return { sdkPath: null, platformTools: null };
}

export function getAdbPath() {
  // 1. Check in PATH
  const whichCmd = IS_WINDOWS ? 'where adb' : 'which adb';
  const inPath = execSafe(whichCmd);
  if (inPath) {
    return inPath.split(/\r?\n/)[0].trim();
  }

  // 2. Check in Android SDK
  const sdk = getAndroidSdkInfo();
  if (sdk.platformTools) {
    const adbFile = path.join(sdk.platformTools, IS_WINDOWS ? 'adb.exe' : 'adb');
    if (fs.existsSync(adbFile)) {
      return adbFile;
    }
  }

  return null;
}

export function checkWindowsLongPaths() {
  if (!IS_WINDOWS) {
    return { enabled: true, note: 'Not a Windows system' };
  }

  try {
    const query = execSafe(
      'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\FileSystem" /v LongPathsEnabled'
    );
    const isEnabled = query.includes('0x1');
    return { enabled: isEnabled, raw: query };
  } catch {
    return { enabled: false, raw: 'Query failed' };
  }
}

export function checkPortUsage(port) {
  try {
    const netstatOut = execSafe(`netstat -ano | findstr :${port}`);
    if (netstatOut && netstatOut.includes('LISTENING')) {
      const line = netstatOut
        .split(/\r?\n/)
        .find((l) => l.includes('LISTENING') && l.includes(`:${port}`));
      if (line) {
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        return { inUse: true, pid, processName: 'node.exe' };
      }
    }
  } catch (_) {}
  return { inUse: false, pid: null, processName: null };
}

export function createDiagnosticLog(prefix = 'build') {
  if (!fs.existsSync(DIAGNOSTICS_DIR)) {
    fs.mkdirSync(DIAGNOSTICS_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `${prefix}_${timestamp}.log`;
  const fullPath = path.join(DIAGNOSTICS_DIR, filename);
  const lastPath = path.join(DIAGNOSTICS_DIR, `last_${prefix}.log`);

  return { fullPath, lastPath, filename };
}

export function extractFirstActionableError(output) {
  if (!output) {
    return { failedTask: 'None', primaryError: 'Unknown' };
  }

  let failedTask = 'Unknown';
  let primaryError = 'Build failed with an unclassified error.';

  const taskMatch = output.match(/> Task (:[\w:-]+) FAILED/);
  if (taskMatch) {
    failedTask = taskMatch[1];
  }

  const lines = output.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l.startsWith('* What went wrong:')) {
      primaryError = lines[i + 1] ? lines[i + 1].trim() : l;
      break;
    }
    if (l.includes('CMake Error') || l.includes('Ninja failed') || l.includes('error:')) {
      primaryError = l;
      break;
    }
  }

  return { failedTask, primaryError };
}

export function safeCleanDirectory(relPath) {
  const absPath = path.resolve(REPO_ROOT, relPath);
  // Guard against deleting anything outside REPO_ROOT
  if (!absPath.startsWith(REPO_ROOT) || absPath === REPO_ROOT) {
    return { removed: false, exists: true, error: 'Target outside repository root' };
  }

  if (!fs.existsSync(absPath)) {
    return { removed: true, exists: false };
  }

  try {
    fs.rmSync(absPath, { recursive: true, force: true });
    return { removed: !fs.existsSync(absPath), exists: fs.existsSync(absPath) };
  } catch (err) {
    return { removed: false, exists: true, error: err.message };
  }
}
