import * as fs from 'fs';
import * as path from 'path';
import { apiClient } from '@/core/api/client';
import { appConfig } from '@/core/config';
import { useDashboardFilterStore } from '@/features/dashboard/stores/dashboardFilter.store';
import { isDevUiPreviewActive, isPreviewEntityId } from '@/shared/preview/previewFlag';

describe('Sprint 1 Executive Home & Bundle Isolation', () => {
  const originalPreview = appConfig.enableDevUiPreview;

  afterEach(() => {
    appConfig.enableDevUiPreview = originalPreview;
    apiClient.setDevMockSessionActive(false);
    useDashboardFilterStore.getState().resetFilters();
  });

  it('blocks real API requests when devMockSessionActive is enabled', async () => {
    apiClient.setDevMockSessionActive(true);
    await expect(apiClient.get('/dashboard/home')).rejects.toMatchObject({
      status: 503,
      kind: 'dev_mock_blocked',
    });
  });

  it('identifies synthetic preview IDs and gates preview flag', () => {
    expect(isPreviewEntityId('preview-div-pu')).toBe(true);
    expect(isPreviewEntityId('preview-dept-site')).toBe(true);
    expect(isPreviewEntityId('div-101')).toBe(false);
    expect(isPreviewEntityId(null)).toBe(false);

    appConfig.enableDevUiPreview = false;
    expect(isDevUiPreviewActive()).toBe(false);
    appConfig.enableDevUiPreview = true;
    expect(isDevUiPreviewActive()).toBe(true);
  });

  it('persists period, division, department, and project filters in dashboardFilterStore', () => {
    const store = useDashboardFilterStore.getState();
    store.setPeriod('month');
    store.setDivisionId('preview-div-pu');
    store.setDepartmentId('GIS');
    store.setProjectId('preview-proj-1');

    const updated = useDashboardFilterStore.getState();
    expect(updated.period).toBe('month');
    expect(updated.divisionId).toBe('preview-div-pu');
    expect(updated.departmentId).toBe('GIS');
    expect(updated.projectId).toBe('preview-proj-1');
  });

  it('keeps HomeScreen free of static devUiPreview.dev imports', () => {
    const homeSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/features/dashboard/screens/HomeScreen.tsx'),
      'utf8'
    );
    expect(homeSrc).not.toMatch(/import\s+\{[^}]*\}\s+from\s+['"]@\/shared\/preview\/devUiPreview\.dev['"]/);
    expect(homeSrc).toMatch(/typeof __DEV__ !== 'undefined' && __DEV__ && previewActive/);
  });
});
