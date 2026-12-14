const fs = require('fs');
const path = require('path');

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      continue;
    }
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) {
      parsed[key] = val;
    }
  }
  return parsed;
}

function loadEnv(rootDir = path.resolve(__dirname, '..'), options = {}) {
  const { override = false } = options;
  const baseEnv = parseEnvFile(path.join(rootDir, '.env'));
  const localEnv = parseEnvFile(path.join(rootDir, '.env.local'));
  const merged = { ...baseEnv, ...localEnv };

  for (const [key, value] of Object.entries(merged)) {
    if (override || process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return merged;
}

module.exports = loadEnv;
