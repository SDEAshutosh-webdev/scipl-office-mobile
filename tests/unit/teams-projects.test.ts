import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { teamRepository } from '@/features/teams/repositories/team.repository';
import { projectRepository } from '@/features/projects/repositories/project.repository';
import { MD_TEST_AUTH_CONTEXT } from '../fixtures/mockAuthContext';

describe('Teams & Projects Repository Tests', () => {
  const originalUseMock = appConfig.useMockApi;

  beforeAll(() => {
    appConfig.useMockApi = true;
    apiClient.setAuthContext(MD_TEST_AUTH_CONTEXT);
  });

  afterAll(() => {
    apiClient.setAuthContext(null);
    appConfig.useMockApi = originalUseMock;
  });

  describe('Teams Repository', () => {
    it('lists all teams', async () => {
      const teams = await teamRepository.getTeams();
      expect(teams.length).toBeGreaterThan(0);
      expect(teams[0]).toHaveProperty('lead');
      expect(teams[0]).toHaveProperty('openTasksCount');
    });

    it('filters teams by query keyword', async () => {
      const filtered = await teamRepository.getTeams({ query: 'Drainage' });
      expect(filtered.length).toBe(1);
      expect(filtered[0].name).toContain('Drainage');
    });

    it('fetches team by ID', async () => {
      const team = await teamRepository.getTeamById('t_1');
      expect(team).toBeDefined();
      expect(team?.name).toBe('Ward 12 Drainage Maintenance');
    });
  });

  describe('Projects Repository', () => {
    it('lists all projects', async () => {
      const projects = await projectRepository.getProjects();
      expect(projects.length).toBeGreaterThan(0);
      expect(projects[0]).toHaveProperty('manager');
      expect(projects[0]).toHaveProperty('completionPercentage');
    });

    it('filters projects by query keyword', async () => {
      const filtered = await projectRepository.getProjects({ query: 'Culvert' });
      expect(filtered.length).toBe(1);
      expect(filtered[0].name).toContain('Culvert');
    });

    it('fetches project by ID', async () => {
      const project = await projectRepository.getProjectById('p_1');
      expect(project).toBeDefined();
      expect(project?.name).toBe('Smart Water Metering Rollout');
    });
  });
});
