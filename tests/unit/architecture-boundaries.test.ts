import * as fs from 'fs';
import * as path from 'path';

function collectFiles(dir: string, matcher: (filePath: string) => boolean): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, matcher));
    } else if (matcher(full)) {
      results.push(full);
    }
  }
  return results;
}

describe('Architecture Boundary Enforcement', () => {
  const featuresDir = path.resolve(__dirname, '../../src/features');
  const screenFiles = collectFiles(featuresDir, (p) =>
    p.includes(`${path.sep}screens${path.sep}`) && /\.(ts|tsx)$/.test(p)
  );
  const repositoryFiles = collectFiles(featuresDir, (p) =>
    p.includes(`${path.sep}repositories${path.sep}`) && /\.(ts|tsx)$/.test(p)
  );

  it('forbids mockTransport and mockFixtures imports in all feature screens and repositories', () => {
    const violations: string[] = [];
    for (const file of [...screenFiles, ...repositoryFiles]) {
      const content = fs.readFileSync(file, 'utf8');
      if (/mockTransport|mockFixtures/.test(content)) {
        violations.push(path.relative(process.cwd(), file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids direct apiClient or axios imports in all feature screens', () => {
    const violations: string[] = [];
    for (const file of screenFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/@\/core\/api\/client|from ['"]axios['"]/.test(content)) {
        violations.push(path.relative(process.cwd(), file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids hardcoded employee IDs (emp_1, emp_101, emp_102) and ws_md in feature code', () => {
    const allFeatureFiles = collectFiles(featuresDir, (p) => /\.(ts|tsx)$/.test(p));
    const violations: string[] = [];
    for (const file of allFeatureFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/['"]emp_1['"]|['"]emp_101['"]|['"]emp_102['"]|['"]ws_md['"]/.test(content)) {
        violations.push(path.relative(process.cwd(), file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids mockTransport and mockFixtures imports anywhere in src/ outside client.ts and mockTransport.ts', () => {
    const srcDir = path.resolve(__dirname, '../../src');
    const allSrcFiles = collectFiles(srcDir, (p) => /\.(ts|tsx)$/.test(p));
    const allowed = new Set([
      path.normalize('src/core/api/client.ts'),
      path.normalize('src/core/api/mockTransport.ts'),
    ]);
    const violations: string[] = [];
    for (const file of allSrcFiles) {
      const rel = path.normalize(path.relative(process.cwd(), file));
      if (allowed.has(rel)) continue;
      const content = fs.readFileSync(file, 'utf8');
      if (/mockTransport|mockFixtures/.test(content)) {
        violations.push(rel);
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids core, shared, and design-system from importing business features', () => {
    const restrictedDirs = ['core', 'shared', 'design-system'].map((d) =>
      path.resolve(__dirname, `../../src/${d}`)
    );
    const violations: string[] = [];
    for (const dir of restrictedDirs) {
      const files = collectFiles(dir, (p) => /\.(ts|tsx)$/.test(p));
      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        if (/@\/features\//.test(content)) {
          violations.push(path.relative(process.cwd(), file));
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
