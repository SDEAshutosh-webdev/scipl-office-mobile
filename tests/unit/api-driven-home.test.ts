import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { DepartmentSummaryCard } from '@/features/dashboard/components/DepartmentSummaryCard';
import { dashboardRepository } from '@/features/dashboard/repositories/dashboard.repository';
import { useDashboardFilterStore } from '@/features/dashboard/stores/dashboardFilter.store';

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      surface: '#FFFFFF',
      border: '#ECEEF2',
      accentLight: '#EEF0FF',
      accentDark: '#3730A3',
      accent: '#5B5BD6',
      success: '#22A55B',
      successLight: '#E3F5EA',
      warning: '#E8833A',
      warningLight: '#FCEBDD',
      danger: '#D92D20',
      dangerLight: '#FDE7E7',
      text: '#0F1B33',
      textSecondary: '#3A404C',
      textMuted: '#5B6270',
      primary: '#5B5BD6',
    },
    typography: {
      body: { fontSize: 14, lineHeight: 20 },
      bodyMedium: { fontSize: 14, lineHeight: 20 },
      caption: { fontSize: 11, lineHeight: 15 },
      metricSmall: { fontSize: 18, lineHeight: 22 },
    },
    isDark: false,
    radius: { xs: 4, sm: 8, md: 12, lg: 16, card: 18, hero: 20, full: 999 },
    elevation: { card: {} },
  }),
}));

describe('API-Driven Executive Home, Filters & Unavailable States', () => {
  afterEach(() => {
    apiClient.setDevMockSessionActive(false);
    useDashboardFilterStore.getState().resetFilters();
    jest.restoreAllMocks();
  });

  it('blocks real API requests when devMockSessionActive is enabled', async () => {
    apiClient.setDevMockSessionActive(true);
    await expect(apiClient.get('/dashboard/home')).rejects.toMatchObject({
      status: 503,
      kind: 'dev_mock_blocked',
    });
  });

  it('clears incompatible child selections when parent filters change', () => {
    const store = useDashboardFilterStore.getState();
    store.setDivisionId('div-1');
    store.setDepartmentId('dept-gis');
    store.setTeamId('team-1');
    store.setProjectId('proj-1');

    // Changing division clears department, team, and project
    store.setDivisionId('div-2');
    let state = useDashboardFilterStore.getState();
    expect(state.divisionId).toBe('div-2');
    expect(state.departmentId).toBeNull();
    expect(state.teamId).toBeNull();
    expect(state.projectId).toBeNull();

    // Changing department clears team and project
    store.setDepartmentId('dept-hr');
    store.setTeamId('team-2');
    store.setProjectId('proj-2');
    store.setDepartmentId('dept-it');
    state = useDashboardFilterStore.getState();
    expect(state.departmentId).toBe('dept-it');
    expect(state.teamId).toBeNull();
    expect(state.projectId).toBeNull();
  });

  it('propagates unified filters to dashboardRepository and queryKeys.home', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({
      period: 'month',
      asOfUtc: '2026-12-14T00:00:00Z',
      taskSummary: { total: 0, open: 0, closed: 0, hold: 0, reopened: 0, completionPercentage: 0 },
      attendanceSummary: {
        totalRecords: 0,
        uniqueEmployeeCount: 0,
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        off: 0,
        unknown: 0,
        unit: 'employees',
      },
      dailySummary: { assignedToday: 0, dueToday: 0, myActions: 0 },
      divisions: [],
      teams: [],
      projects: [],
      people: [],
      needsAttention: [],
    });

    await dashboardRepository.getHomeDashboard('month', undefined, {
      divisionId: 'div-1',
      departmentId: 'dept-gis',
      teamId: 'team-1',
      projectId: 'proj-1',
    });

    expect(getSpy).toHaveBeenCalledWith(
      '/dashboard/home',
      expect.objectContaining({
        params: expect.objectContaining({
          divisionId: 'div-1',
          departmentId: 'dept-gis',
          teamId: 'team-1',
          projectId: 'proj-1',
        }),
      })
    );

    const key = queryKeys.home('org-1', 'month', 'acc-1', 1, 'div-1', 'dept-gis', 'team-1', 'proj-1');
    expect(key[key.length - 1]).toEqual({
      period: 'month',
      divisionId: 'div-1',
      departmentId: 'dept-gis',
      teamId: 'team-1',
      projectId: 'proj-1',
    });
  });

  it('distinguishes missing (null) metrics from valid zero (0) in DepartmentSummaryCard without inventing status labels', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const missingHtml = renderToStaticMarkup(
      React.createElement(DepartmentSummaryCard, {
        department: {
          id: 'dept-gis',
          code: 'GIS',
          name: 'GIS Department',
          leadName: null,
          activeProjects: null,
          staffCount: null,
          openTasks: null,
          overdueTasks: null,
          completionPercentage: null,
          statusLabel: null,
        },
      })
    );
    expect(missingHtml).toContain('—');
    expect(missingHtml).not.toContain('Watch');
    expect(missingHtml).not.toContain('On track');
    expect(missingHtml).not.toContain('Needs attention');

    const zeroHtml = renderToStaticMarkup(
      React.createElement(DepartmentSummaryCard, {
        department: {
          id: 'dept-site',
          code: 'SITE',
          name: 'Site Department',
          leadName: 'Lead Name',
          activeProjects: 0,
          staffCount: 0,
          openTasks: 0,
          overdueTasks: 0,
          completionPercentage: 0,
          statusLabel: 'On track',
        },
      })
    );
    expect(zeroHtml).toContain('0%');
    expect(zeroHtml).toContain('On track');
  });

  it('ensures no runtime preview modules or ENABLE_DEV_UI_PREVIEW remain in src/', () => {
    expect(fs.existsSync(path.resolve(__dirname, '../../src/shared/preview'))).toBe(false);
    expect(
      fs.existsSync(path.resolve(__dirname, '../../src/design-system/components/DevPreviewBanner.tsx'))
    ).toBe(false);
    const configSrc = fs.readFileSync(
      path.resolve(__dirname, '../../src/core/config/index.ts'),
      'utf8'
    );
    expect(configSrc).not.toMatch(/ENABLE_DEV_UI_PREVIEW|enableDevUiPreview/);
  });
});
