import { QueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { useSessionStore } from '@/engines/session/session.service';
import {
  assertProjectActionExecution,
  assertTeamActionExecution,
} from '@/features/masters/hooks/executionAuthGuard';
import { teamRepository, buildTeamQueryParams } from '@/features/teams/repositories/team.repository';
import { projectRepository, buildWorkProjectQueryParams } from '@/features/projects/repositories/project.repository';
import { teamProjectKeys } from '@/features/teams/hooks/teamProjectKeys';
import {
  buildProjectSchema,
  buildTeamSchema,
} from '@/features/teams/hooks/teamProjectFormSchemas';
import en from '@/i18n/en.json';
import mr from '@/i18n/mr.json';
import { i18n } from '@/i18n';

const mockEnvelope = <T>(data: T, statusCode = 200) => ({
  success: true,
  statusCode,
  message: 'OK',
  data,
  errors: null,
  timestamp: '2026-12-15T10:00:00Z',
});

const sampleTeam = {
  id: 10,
  teamCode: 'THN_SQ1',
  teamName: 'Thane Survey Squad',
  divisionId: 1,
  divisionName: 'Konkan Division',
  municipalCorporationId: 1,
  departmentId: 2,
  managerUserId: 1,
  managerName: 'Division Manager',
  leadUserId: 2,
  leadName: 'Team Lead',
  description: 'Survey team',
  memberCount: 3,
  activeWorkItemsCount: 5,
  completedWorkItemsCount: 12,
  status: 'ACTIVE',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: null,
  members: [],
};

const sampleProject = {
  id: 21,
  projectKey: 'THN-CAD',
  projectName: 'Thane Cadastral',
  description: 'GIS mapping',
  divisionId: 1,
  divisionName: 'Konkan Division',
  municipalCorporationId: 1,
  municipalCorporationName: 'Thane Municipal Corporation',
  departmentId: 2,
  departmentName: 'Survey Department',
  projectManagerUserId: 1,
  projectManagerName: 'Project Manager',
  leadCoordinatorUserId: 2,
  leadCoordinatorName: 'Lead Coordinator',
  methodology: 'TASK_MANAGEMENT',
  startDate: '2026-12-01T00:00:00Z',
  targetEndDate: '2027-03-31T00:00:00Z',
  actualEndDate: null,
  statusId: 1,
  statusCode: 'PROJECT_PLANNING',
  statusName: 'Planning',
  statusColorHex: '#607D8B',
  workItemCount: 10,
  activeWorkItemsCount: 6,
  completedWorkItemsCount: 4,
  progressPercentage: 40,
};

describe('M6 Teams, Members & Projects — Contracts, Repositories & Security', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      accountId: 'acc-100',
      organisationId: 'SCIPL',
      permissionGeneration: 1,
      roleAssignments: [
        {
          roleId: 'ADMIN',
          roleCode: 'ADMIN',
          roleName: 'Admin',
          scopeType: 'organisation',
          scopeId: 'SCIPL',
          capabilities: ['teams.view', 'teams.manage', 'projects.view', 'projects.manage'],
        },
      ],
      capabilities: ['teams.view', 'teams.manage', 'projects.view', 'projects.manage'],
    });
  });

  it('builds server-side pagination and filter parameters for Teams and Projects', () => {
    const teamParams = buildTeamQueryParams({
      pageNumber: 2,
      pageSize: 15,
      searchTerm: 'Thane',
      divisionId: 1,
      status: 'ACTIVE',
    });
    expect(teamParams).toMatchObject({
      pageNumber: 2,
      pageSize: 15,
      searchTerm: 'Thane',
      divisionId: 1,
      status: 'ACTIVE',
    });

    const allStatusParams = buildTeamQueryParams({ status: 'ALL' });
    expect(allStatusParams.status).toBeUndefined();

    const projectParams = buildWorkProjectQueryParams({
      pageNumber: 3,
      pageSize: 20,
      divisionId: 1,
      statusId: 2,
    });
    expect(projectParams).toMatchObject({
      pageNumber: 3,
      pageSize: 20,
      divisionId: 1,
      statusId: 2,
    });
  });

  it('fetches paginated teams, my-teams, and team details from /api/Teams', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce(
        mockEnvelope({
          items: [sampleTeam],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 15,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        })
      )
      .mockResolvedValueOnce(mockEnvelope([sampleTeam]))
      .mockResolvedValueOnce(mockEnvelope(sampleTeam));

    const paged = await teamRepository.listTeams({ pageNumber: 1, pageSize: 15 });
    expect(paged.items).toHaveLength(1);
    expect(paged.items[0].teamCode).toBe('THN_SQ1');

    const mine = await teamRepository.getMyTeams();
    expect(mine).toHaveLength(1);

    const detail = await teamRepository.getTeamById(10);
    expect(detail.id).toBe(10);
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/Teams', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/Teams/my-teams', expect.any(Object));
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/Teams/10', expect.any(Object));
  });

  it('performs team create, update, delete, and member lifecycle calls', async () => {
    const postSpy = jest
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce(mockEnvelope(sampleTeam, 201))
      .mockResolvedValueOnce(
        mockEnvelope({
          id: 55,
          teamId: 10,
          userId: 99,
          fullName: 'Field Staff',
          employeeCode: 'SCPL-099',
          email: null,
          phoneNumber: '9822000099',
          primaryCorporateRole: 'EMPLOYEE',
          memberRoleId: 1,
          roleCode: 'SURVEYOR',
          roleName: 'Field Surveyor',
          activeTasksCount: 2,
          joinedDate: '2026-12-15',
          isActive: true,
        })
      );
    const putSpy = jest
      .spyOn(apiClient, 'put')
      .mockResolvedValueOnce(mockEnvelope({ ...sampleTeam, status: 'ARCHIVED' }))
      .mockResolvedValueOnce(
        mockEnvelope({
          id: 55,
          teamId: 10,
          userId: 99,
          fullName: 'Field Staff',
          employeeCode: 'SCPL-099',
          email: null,
          phoneNumber: '9822000099',
          primaryCorporateRole: 'EMPLOYEE',
          memberRoleId: 2,
          roleCode: 'LEAD',
          roleName: 'Team Lead',
          activeTasksCount: 2,
          joinedDate: '2026-12-15',
          isActive: true,
        })
      );
    const deleteSpy = jest
      .spyOn(apiClient, 'delete')
      .mockResolvedValue(mockEnvelope(null));

    const created = await teamRepository.createTeam({
      teamCode: 'THN_SQ1',
      teamName: 'Thane Survey Squad',
      divisionId: 1,
      leadUserId: 2,
    });
    expect(created.id).toBe(10);

    const archived = await teamRepository.updateTeam(10, { status: 'ARCHIVED' });
    expect(archived.status).toBe('ARCHIVED');

    const assigned = await teamRepository.addTeamMember(10, { userId: 99, memberRoleId: 1 });
    expect(assigned.roleCode).toBe('SURVEYOR');

    const updatedRole = await teamRepository.updateTeamMemberRole(10, 99, { memberRoleId: 2 });
    expect(updatedRole.roleCode).toBe('LEAD');

    await teamRepository.removeTeamMember(10, 99);
    await teamRepository.deleteTeam(10);

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(putSpy).toHaveBeenCalledTimes(2);
    expect(deleteSpy).toHaveBeenCalledWith('/api/Teams/10/members/99');
    expect(deleteSpy).toHaveBeenCalledWith('/api/Teams/10');
  });

  it('uses page/search params for GET /api/Users/assignable', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce(
      mockEnvelope({
        items: [
          {
            userId: 99,
            employeeCode: 'SCPL-099',
            fullName: 'Field Staff',
            email: null,
            phoneNumber: '9822000099',
            primaryRole: 'EMPLOYEE',
            divisionId: 1,
            divisionName: 'Konkan Division',
            currentSquadCount: 1,
          },
        ],
        totalCount: 1,
        pageNumber: 1,
        pageSize: 15,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      })
    );

    const res = await teamRepository.getAssignableUsers({
      search: 'Field',
      divisionId: 1,
      page: 2,
      pageSize: 15,
    });
    expect(res.items[0].employeeCode).toBe('SCPL-099');
    expect(getSpy).toHaveBeenCalledWith(
      '/api/Users/assignable',
      expect.objectContaining({
        params: { page: 2, pageSize: 15, search: 'Field', divisionId: 1 },
      })
    );
  });

  it('fetches and mutates WorkProjects with Zod validation', async () => {
    jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce(
        mockEnvelope({
          items: [sampleProject],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 15,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        })
      )
      .mockResolvedValueOnce(mockEnvelope(sampleProject));
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce(mockEnvelope(sampleProject, 201));
    jest
      .spyOn(apiClient, 'put')
      .mockResolvedValueOnce(mockEnvelope({ ...sampleProject, statusId: 2, statusName: 'Active' }));
    const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValueOnce(mockEnvelope(null));

    const list = await projectRepository.listProjects({ pageNumber: 1, pageSize: 15 });
    expect(list.items[0].projectKey).toBe('THN-CAD');

    const detail = await projectRepository.getProjectById(21);
    expect(detail.progressPercentage).toBe(40);

    const created = await projectRepository.createProject({
      projectKey: 'THN-CAD',
      projectName: 'Thane Cadastral',
      divisionId: 1,
      methodology: 'TASK_MANAGEMENT',
    });
    expect(created.id).toBe(21);

    const updated = await projectRepository.updateProject(21, { statusId: 2 });
    expect(updated.statusId).toBe(2);

    await projectRepository.deleteProject(21);
    expect(deleteSpy).toHaveBeenCalledWith('/api/WorkProjects/21');
  });

  it('validates project key format and targetEndDate >= startDate', () => {
    const projectSchema = buildProjectSchema((k) => i18n.t(k));

    const badKey = projectSchema.safeParse({
      projectKey: 'bad key!',
      projectName: 'Test',
      divisionId: 1,
      methodology: 'TASK_MANAGEMENT',
      startDate: '2026-12-15',
      targetEndDate: '2026-12-20',
    });
    expect(badKey.success).toBe(false);

    const badDates = projectSchema.safeParse({
      projectKey: 'THN-CAD',
      projectName: 'Test',
      divisionId: 1,
      methodology: 'TASK_MANAGEMENT',
      startDate: '2026-12-20',
      targetEndDate: '2026-12-10',
    });
    expect(badDates.success).toBe(false);

    const valid = projectSchema.safeParse({
      projectKey: 'thn-cad',
      projectName: 'Test',
      divisionId: 1,
      methodology: 'TASK_MANAGEMENT',
      startDate: '2026-12-10',
      targetEndDate: '2026-12-20',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.projectKey).toBe('THN-CAD');
    }

    const teamSchema = buildTeamSchema((k) => i18n.t(k));
    const missingLead = teamSchema.safeParse({
      teamCode: 'SQ1',
      teamName: 'Squad 1',
      divisionId: 1,
      leadUserId: 0,
    });
    expect(missingLead.success).toBe(false);
  });

  it('blocks unauthorized team/project mutations and isolates account-scoped cache keys', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      accountId: 'emp-200',
      organisationId: 'SCIPL',
      permissionGeneration: 2,
      roleAssignments: [
        {
          roleId: 'EMPLOYEE',
          roleCode: 'EMPLOYEE',
          roleName: 'Employee',
          scopeType: 'organisation',
          scopeId: 'SCIPL',
          capabilities: ['teams.view', 'projects.view'],
        },
      ],
      capabilities: ['teams.view', 'projects.view'],
    });

    expect(() => assertTeamActionExecution('create')).toThrow();
    expect(() => assertTeamActionExecution('edit')).toThrow();
    expect(() => assertTeamActionExecution('delete')).toThrow();
    expect(() => assertProjectActionExecution('create')).toThrow();
    expect(() => assertProjectActionExecution('edit')).toThrow();
    expect(() => assertProjectActionExecution('delete')).toThrow();

    const k1 = teamProjectKeys.teamsRoot('SCIPL', 'acc-100', 1);
    const k2 = teamProjectKeys.teamsRoot('SCIPL', 'emp-200', 2);
    expect(k1).not.toEqual(k2);

    const qc = new QueryClient();
    qc.setQueryData(teamProjectKeys.teamList('SCIPL', 'acc-100', 1, {}), [sampleTeam]);
    void qc.invalidateQueries({ queryKey: teamProjectKeys.teamsRoot('SCIPL', 'emp-200', 2) });
    expect(qc.getQueryState(teamProjectKeys.teamList('SCIPL', 'acc-100', 1, {}))?.isInvalidated).toBe(false);
  });

  it('maintains complete EN and MR key parity for all workspace.* translations', () => {
    const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) => {
        const next = prefix ? `${prefix}.${k}` : k;
        return typeof v === 'object' && v !== null
          ? collectKeys(v as Record<string, unknown>, next)
          : [next];
      });

    const enKeys = collectKeys((en as Record<string, unknown>).workspace as Record<string, unknown>).sort();
    const mrKeys = collectKeys((mr as Record<string, unknown>).workspace as Record<string, unknown>).sort();
    expect(enKeys.length).toBeGreaterThan(50);
    expect(enKeys).toEqual(mrKeys);
  });
});
