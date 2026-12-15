import { radius } from '@/design-system/tokens/radius';
import { i18n } from '@/i18n';
import en from '@/i18n/en.json';
import mr from '@/i18n/mr.json';
import fs from 'fs';
import path from 'path';

describe('UX V2.0 & Unslop Standards', () => {
  it('enforces 4px-scale nested radii without off-grid values', () => {
    expect(radius.xs).toBe(4);
    expect(radius.sm).toBe(6);
    expect(radius.md).toBe(8);
    expect(radius.lg).toBe(12);
    expect(radius.card).toBe(12);
    expect(radius.hero).toBe(16);
    expect(radius.sheet).toBe(20);
  });

  it('removes emoji from FormError and pill bloat from Badge and FilterChips', () => {
    const formErrorSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/design-system/forms/FormError.tsx'),
      'utf8'
    );
    expect(formErrorSrc).not.toContain('⚠️');
    expect(formErrorSrc).toContain('AlertCircle');

    const badgeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/design-system/primitives/Badge.tsx'),
      'utf8'
    );
    expect(badgeSrc).not.toContain('radius.full');

    const chipsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/design-system/components/FilterChips.tsx'),
      'utf8'
    );
    expect(chipsSrc).not.toContain('radius.full');
  });

  it('installs project-level Unslop skill with upstream attribution and CC BY 4.0 license', () => {
    const skillPath = path.resolve(process.cwd(), '.agents/skills/unslop/SKILL.md');
    const licensePath = path.resolve(process.cwd(), '.agents/skills/unslop/LICENSE');
    const upstreamPath = path.resolve(process.cwd(), '.agents/skills/unslop/UPSTREAM.md');

    expect(fs.existsSync(skillPath)).toBe(true);
    expect(fs.existsSync(licensePath)).toBe(true);
    expect(fs.existsSync(upstreamPath)).toBe(true);
    const upstream = fs.readFileSync(upstreamPath, 'utf8');
    expect(upstream).toContain('Damir Sokolovsky');
    expect(upstream).toContain('896748a3220f50b16070b065941d9abba9e9b4f3');
  });

  it('does not map workItemCount to memberCount in useProjectsQuery', () => {
    const useProjectsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/projects/hooks/useProjects.ts'),
      'utf8'
    );
    expect(useProjectsSrc).not.toContain('memberCount: p.workItemCount');
  });

  it('maintains EN and MR parity for filter and infinite-scroll localization keys', () => {
    const keys = [
      'workspace.common.filtersButton',
      'workspace.common.filtersTitle',
      'workspace.common.applyFilters',
      'workspace.common.resetFilters',
      'workspace.common.loadingMore',
      'workspace.common.endOfList',
      'workspace.common.loadMoreError',
      'workspace.common.tapToRetry',
    ] as const;

    for (const k of keys) {
      i18n.setLanguage('en');
      const enVal = i18n.t(k);
      i18n.setLanguage('mr');
      const mrVal = i18n.t(k);
      expect(enVal).toBeTruthy();
      expect(mrVal).toBeTruthy();
      expect(enVal).not.toBe(k);
      expect(mrVal).not.toBe(k);
    }
    i18n.setLanguage('en');
    expect((en as any).workspace.common.filtersButton).toBe('Filters');
    expect((mr as any).workspace.common.filtersButton).toBe('फिल्टर');
  });
});
