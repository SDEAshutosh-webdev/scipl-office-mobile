import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const VERIFY_ONLY = process.argv.includes('--verify');

const SYNC_MAP = [
  ['AGENTS.md', 'SCIPL-Antigravity-Workspace-Rules/AGENTS.md'],
  ['.agents/rules/architecture.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/architecture.md'],
  ['.agents/rules/coding-standards.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/coding-standards.md'],
  ['.agents/rules/design-system.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/design-system.md'],
  ['.agents/rules/security.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/security.md'],
  ['.agents/rules/project-continuity.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/project-continuity.md'],
  ['docs/agent-workflow/START-PROMPT.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/START-PROMPT.md'],
  ['docs/agent-workflow/STATUS.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/STATUS.md'],
  ['docs/agent-workflow/REMEDIATION-QUEUE.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/REMEDIATION-QUEUE.md'],
  ['.agents/rules/project-continuity.md', 'SCIPL-Project-Continuity-Addon/.agents/rules/project-continuity.md'],
  ['docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md', 'SCIPL-Project-Continuity-Addon/docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md'],
  ['AGENTS.md', 'SCIPL-Office-Agent-Pack/AGENTS.md'],
  ['docs/agent-workflow/START-PROMPT.md', 'SCIPL-Office-Agent-Pack/START-HERE-PROMPT.md'],
];

const PACKAGES = [
  'SCIPL-Antigravity-Workspace-Rules',
  'SCIPL-Office-Agent-Pack',
  'SCIPL-Project-Continuity-Addon',
];

function normalizeText(content) {
  return content.replace(/\r\n/g, '\n').trimEnd() + '\n';
}

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (entry.isFile() && entry.name !== 'MANIFEST.sha256') {
      results.push({ full, rel: path.relative(baseDir, full).replace(/\\/g, '/') });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

function getGitRev(subpath) {
  try {
    const cwd = subpath ? path.join(ROOT, subpath) : ROOT;
    return execSync('git rev-parse --short HEAD', { cwd, encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function writeManifest(pkgName) {
  const pkgDir = path.join(ROOT, pkgName);
  const files = walkFiles(pkgDir);
  const lines = files.map((f) => `${sha256File(f.full)}  ${f.rel}`);
  fs.writeFileSync(path.join(pkgDir, 'MANIFEST.sha256'), lines.join('\n') + '\n', 'utf8');
  return files.length;
}

function verifyManifest(pkgName) {
  const pkgDir = path.join(ROOT, pkgName);
  const manifestPath = path.join(pkgDir, 'MANIFEST.sha256');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing MANIFEST.sha256 in ${pkgName}`);
  }
  const actual = walkFiles(pkgDir).map((f) => `${sha256File(f.full)}  ${f.rel}`);
  const expected = normalizeText(fs.readFileSync(manifestPath, 'utf8')).trimEnd().split('\n');
  if (actual.length !== expected.length) {
    throw new Error(`Manifest count mismatch in ${pkgName}: ${actual.length} vs ${expected.length}`);
  }
  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== expected[i]) {
      throw new Error(`Manifest checksum mismatch in ${pkgName} at entry ${i + 1}: ${actual[i]}`);
    }
  }
  return actual.length;
}

// 1. Copy canonical files (unless --verify)
if (!VERIFY_ONLY) {
  for (const [srcRel, dstRel] of SYNC_MAP) {
    const dstPath = path.join(ROOT, dstRel);
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });
    const normalized = normalizeText(fs.readFileSync(path.join(ROOT, srcRel), 'utf8'));
    fs.writeFileSync(dstPath, normalized, 'utf8');
  }
}

// 2. Verify normalized content equality
for (const [srcRel, dstRel] of SYNC_MAP) {
  const srcText = normalizeText(fs.readFileSync(path.join(ROOT, srcRel), 'utf8'));
  const dstText = normalizeText(fs.readFileSync(path.join(ROOT, dstRel), 'utf8'));
  if (srcText !== dstText) {
    throw new Error(`Sync mismatch: ${srcRel} !== ${dstRel}`);
  }
}

// 3. Verify Always On YAML frontmatter
const ruleFiles = [
  '.agents/rules/architecture.md',
  '.agents/rules/coding-standards.md',
  '.agents/rules/design-system.md',
  '.agents/rules/security.md',
  '.agents/rules/project-continuity.md',
];
for (const rf of ruleFiles) {
  const text = normalizeText(fs.readFileSync(path.join(ROOT, rf), 'utf8'));
  if (!text.startsWith('---\ntrigger: always_on\ndescription: ')) {
    throw new Error(`Missing Always On YAML frontmatter in ${rf}`);
  }
}

// 4. Freshness & portability checks on active docs
const activeDocs = [
  'AGENTS.md',
  'docs/agent-workflow/START-PROMPT.md',
  'docs/agent-workflow/STATUS.md',
  'docs/agent-workflow/REMEDIATION-QUEUE.md',
  'docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md',
  'SCIPL-Office-Agent-Pack/docs/07-master-audit-prompt.md',
];
for (const doc of activeDocs) {
  const text = fs.readFileSync(path.join(ROOT, doc), 'utf8');
  if (text.includes('file:///')) {
    throw new Error(`Non-portable file:/// link found in ${doc}`);
  }
  if (/Resume.*Phase 2/i.test(text)) {
    throw new Error(`Obsolete Phase 2 resume instruction found in ${doc}`);
  }
}

// 5. Write or verify manifests
const counts = {};
for (const pkg of PACKAGES) {
  counts[pkg] = VERIFY_ONLY ? verifyManifest(pkg) : writeManifest(pkg);
}

const revisions = {
  frontend: getGitRev(''),
  backend: getGitRev('DirectorDashboard-BackEnd'),
  database: getGitRev('DirectorDashboard-Database'),
};

console.log(
  VERIFY_ONLY ? 'VERIFY_OK' : 'SYNC_OK',
  JSON.stringify({
    mode: VERIFY_ONLY ? 'verify' : 'sync',
    revisions,
    syncedPairs: SYNC_MAP.length,
    alwaysOnRules: ruleFiles.length,
    manifests: counts,
  })
);
