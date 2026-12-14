import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SYNC_MAP = [
  // SCIPL-Antigravity-Workspace-Rules
  ['AGENTS.md', 'SCIPL-Antigravity-Workspace-Rules/AGENTS.md'],
  ['.agents/rules/architecture.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/architecture.md'],
  ['.agents/rules/coding-standards.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/coding-standards.md'],
  ['.agents/rules/design-system.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/design-system.md'],
  ['.agents/rules/security.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/security.md'],
  ['.agents/rules/project-continuity.md', 'SCIPL-Antigravity-Workspace-Rules/.agents/rules/project-continuity.md'],
  ['docs/agent-workflow/START-PROMPT.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/START-PROMPT.md'],
  ['docs/agent-workflow/STATUS.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/STATUS.md'],
  ['docs/agent-workflow/REMEDIATION-QUEUE.md', 'SCIPL-Antigravity-Workspace-Rules/docs/agent-workflow/REMEDIATION-QUEUE.md'],

  // SCIPL-Project-Continuity-Addon
  ['.agents/rules/project-continuity.md', 'SCIPL-Project-Continuity-Addon/.agents/rules/project-continuity.md'],
  ['docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md', 'SCIPL-Project-Continuity-Addon/docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md'],

  // SCIPL-Office-Agent-Pack
  ['AGENTS.md', 'SCIPL-Office-Agent-Pack/AGENTS.md'],
  ['docs/agent-workflow/START-PROMPT.md', 'SCIPL-Office-Agent-Pack/START-HERE-PROMPT.md'],
];

function normalizeText(content) {
  return content.replace(/\r\n/g, '\n').trimEnd() + '\n';
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (entry.isFile() && entry.name !== 'MANIFEST.sha256') {
      results.push({
        full,
        rel: path.relative(baseDir, full).replace(/\\/g, '/'),
      });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

function writeManifest(pkgName) {
  const pkgDir = path.join(ROOT, pkgName);
  const files = walkFiles(pkgDir);
  const lines = files.map((f) => `${sha256File(f.full)}  ${f.rel}`);
  fs.writeFileSync(path.join(pkgDir, 'MANIFEST.sha256'), lines.join('\n') + '\n', 'utf8');
  return files.length;
}

// 1. Copy canonical files into packages
for (const [srcRel, dstRel] of SYNC_MAP) {
  const srcPath = path.join(ROOT, srcRel);
  const dstPath = path.join(ROOT, dstRel);
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  const normalized = normalizeText(fs.readFileSync(srcPath, 'utf8'));
  fs.writeFileSync(dstPath, normalized, 'utf8');
}

// 2. Verify normalized content equality
for (const [srcRel, dstRel] of SYNC_MAP) {
  const srcText = normalizeText(fs.readFileSync(path.join(ROOT, srcRel), 'utf8'));
  const dstText = normalizeText(fs.readFileSync(path.join(ROOT, dstRel), 'utf8'));
  if (srcText !== dstText) {
    throw new Error(`Sync mismatch: ${srcRel} !== ${dstRel}`);
  }
}

// 3. Verify Always On YAML frontmatter on all .agents/rules/*.md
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

// 4. Write package manifests
const packages = [
  'SCIPL-Antigravity-Workspace-Rules',
  'SCIPL-Office-Agent-Pack',
  'SCIPL-Project-Continuity-Addon',
];

const counts = {};
for (const pkg of packages) {
  counts[pkg] = writeManifest(pkg);
}

console.log('SYNC_OK', JSON.stringify({ syncedPairs: SYNC_MAP.length, alwaysOnRules: ruleFiles.length, manifests: counts }));
