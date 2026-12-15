import { apiClient } from '@/core/api/client';
import { useSessionStore } from '@/engines/session/session.service';
import { teamRbacRepository } from '@/features/masters/repositories/teamRbac.repository';
import {
  assertMasterAdminExecution,
  assertSuperAdminExecution,
} from '@/features/masters/hooks/executionAuthGuard';
import {
  buildTeamPermissionDraftMap,
  computeChangedTeamPermissions,
} from '@/features/masters/hooks/teamRbacDraft';
import { canAccessRoute } from '@/navigation/navigationRegistry';
import en from '@/i18n/en.json';
import mr from '@/i18n/mr.json';

describe('M5 — Team Roles & Permissions Integration', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useSessionStore.setState({
      isAuthenticated: false,
      sessionSource: null,
      organisationId: '',
      accountId: '',
      roleAssignments: [],
      capabilities: [],
    });
  });

  function setSessionRole(roleCode: 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE') {
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      organisationId: '1',
      accountId: `acc-${roleCode.toLowerCase()}`,
      roleAssignments: [
        {
          roleId: roleCode === 'SUPER_ADMIN' ? '1' : roleCode === 'ADMIN' ? '2' : '3',
          roleCode,
          roleName: roleCode,
          scopeType: 'organisation',
          scopeId: '1',
          capabilities: [],
        },
      ],
    });
  }

  it('teamRbacRepository.listTeamMemberRoles calls /api/TeamMemberRoles with BaseQueryParameters and parses PagedResult', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        items: [
          {
            id: 1,
            roleCode: 'LEAD',
            roleName: 'Team Lead',
            description: 'Leads squad execution',
            colorHex: '#2563EB',
            displayOrder: 1,
            isActive: true,
          },
        ],
        totalCount: 1,
        pageNumber: 1,
        pageSize: 20,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
    });

    const res = await teamRbacRepository.listTeamMemberRoles({
      pageNumber: 1,
      pageSize: 20,
      searchTerm: 'lead',
      isActive: true,
    });

    expect(getSpy).toHaveBeenCalledWith(
      '/api/TeamMemberRoles',
      expect.objectContaining({
        params: expect.objectContaining({
          pageNumber: 1,
          pageSize: 20,
          searchTerm: 'lead',
          isActive: true,
        }),
      })
    );
    expect(res.items).toHaveLength(1);
    expect(res.items[0].roleCode).toBe('LEAD');
    expect(res.totalCount).toBe(1);
  });

  it('teamRbacRepository supports create, update, and delete on /api/TeamMemberRoles', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      success: true,
      statusCode: 201,
      data: {
        id: 7,
        roleCode: 'QA_LEAD',
        roleName: 'QA Lead',
        description: 'Verifies deliverables',
        colorHex: '#10B981',
        displayOrder: 4,
        isActive: true,
      },
    });
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        id: 7,
        roleCode: 'QA_LEAD',
        roleName: 'QA Lead Updated',
        description: 'Verifies deliverables',
        colorHex: '#10B981',
        displayOrder: 4,
        isActive: false,
      },
    });
    const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: null,
    });

    const created = await teamRbacRepository.createTeamMemberRole({
      roleCode: 'QA_LEAD',
      roleName: 'QA Lead',
      colorHex: '#10B981',
      displayOrder: 4,
    });
    expect(created.id).toBe(7);
    expect(postSpy).toHaveBeenCalledWith('/api/TeamMemberRoles', expect.objectContaining({ roleCode: 'QA_LEAD' }));

    const updated = await teamRbacRepository.updateTeamMemberRole(7, {
      roleName: 'QA Lead Updated',
      isActive: false,
    });
    expect(updated.isActive).toBe(false);
    expect(putSpy).toHaveBeenCalledWith('/api/TeamMemberRoles/7', {
      roleName: 'QA Lead Updated',
      isActive: false,
    });

    await teamRbacRepository.deleteTeamMemberRole(7);
    expect(deleteSpy).toHaveBeenCalledWith('/api/TeamMemberRoles/7');
  });

  it('teamRbacRepository integrates /api/task-rbac matrix, subscreens, role update, and effective permissions', async () => {
    const getSpy = jest.spyOn(apiClient, 'get');
    getSpy
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: [
          {
            roleId: 1,
            roleCode: 'LEAD',
            roleName: 'Team Lead',
            displayOrder: 1,
            permissions: [
              {
                id: 11,
                teamMemberRoleId: 1,
                roleCode: 'LEAD',
                roleName: 'Team Lead',
                subScreenCode: 'TASK_BOARD',
                subScreenName: 'Task Board',
                canView: true,
                canCreate: true,
                canEdit: true,
                canDelete: false,
                canAssign: true,
                canVerify: true,
                canClose: true,
                isActive: true,
              },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: [
          {
            subScreenCode: 'TASK_BOARD',
            name: 'Task Board',
            routePath: '/tasks/board',
            module: 'TASKS',
            supportedActions: ['View', 'Create', 'Edit', 'Assign', 'Verify', 'Close'],
          },
        ],
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          userId: 5,
          teamId: 2,
          teamCode: 'GIS-1',
          teamName: 'GIS Squad',
          squadRoles: ['LEAD'],
          isGlobalAdminOrManager: false,
          subScreens: {
            TASK_BOARD: {
              subScreenCode: 'TASK_BOARD',
              subScreenName: 'Task Board',
              canView: true,
              canCreate: true,
              canEdit: true,
              canDelete: false,
              canAssign: true,
              canVerify: true,
              canClose: true,
            },
          },
        },
      });

    const matrix = await teamRbacRepository.getPermissionMatrix();
    expect(matrix).toHaveLength(1);
    expect(matrix[0].permissions[0].canAssign).toBe(true);

    const subScreens = await teamRbacRepository.getSubScreens();
    expect(subScreens[0].supportedActions).toContain('Verify');

    const effective = await teamRbacRepository.getEffectivePermissions({ teamId: 2 });
    expect(effective.subScreens.TASK_BOARD.canClose).toBe(true);

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: matrix[0],
    });
    const updated = await teamRbacRepository.updatePermissionsForRole(1, {
      roleId: 1,
      permissions: [
        {
          subScreenCode: 'TASK_BOARD',
          subScreenName: 'Task Board',
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: false,
          canAssign: true,
          canVerify: true,
          canClose: false,
          isActive: true,
        },
      ],
    });
    expect(putSpy).toHaveBeenCalledWith('/api/task-rbac/roles/1', expect.objectContaining({ roleId: 1 }));
    expect(updated.roleCode).toBe('LEAD');
  });

  it('buildTeamPermissionDraftMap and computeChangedTeamPermissions compute dirty diffs accurately', () => {
    const baseline = buildTeamPermissionDraftMap(
      [
        {
          id: 1,
          teamMemberRoleId: 1,
          roleCode: 'DEV',
          roleName: 'Developer',
          subScreenCode: 'TASK_LIST',
          subScreenName: 'Task List',
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: false,
          canAssign: false,
          canVerify: false,
          canClose: false,
          isActive: true,
        },
      ],
      [
        {
          subScreenCode: 'TASK_LIST',
          name: 'Task List',
          routePath: '/tasks',
          module: 'TASKS',
          supportedActions: ['View', 'Create', 'Edit'],
        },
        {
          subScreenCode: 'QA_GATE',
          name: 'QA Gate',
          routePath: '/tasks/qa',
          module: 'TASKS',
          supportedActions: ['View', 'Verify'],
        },
      ]
    );

    expect(Object.keys(baseline)).toEqual(['TASK_LIST', 'QA_GATE']);
    expect(baseline.QA_GATE.canView).toBe(false);
    expect(computeChangedTeamPermissions(baseline, baseline)).toHaveLength(0);

    const draft = {
      ...baseline,
      QA_GATE: { ...baseline.QA_GATE, canView: true, canVerify: true },
    };
    const changed = computeChangedTeamPermissions(baseline, draft);
    expect(changed).toHaveLength(1);
    expect(changed[0].subScreenCode).toBe('QA_GATE');
    expect(changed[0].canVerify).toBe(true);
  });

  it('enforces M5 navigation and execution authorization (ADMIN read/TeamMemberRoles, SUPER_ADMIN matrix edit, EMPLOYEE denied)', () => {
    const makeCtx = (isMasterAdmin: boolean, isSuperAdmin: boolean) => ({
      isAuthenticated: true,
      organisationId: '1',
      sessionSource: 'real' as const,
      isMasterAdmin,
      isSuperAdmin,
      canSee: () => false,
      canAccess: () => false,
    });

    expect(canAccessRoute('TeamMemberRoleMaster', makeCtx(false, false))).toBe(false);
    expect(canAccessRoute('TeamRolePermissions', makeCtx(false, false))).toBe(false);
    expect(canAccessRoute('TeamMemberRoleMaster', makeCtx(true, false))).toBe(true);
    expect(canAccessRoute('TeamRolePermissions', makeCtx(true, false))).toBe(true);
    expect(canAccessRoute('TeamRolePermissions', makeCtx(true, true))).toBe(true);

    setSessionRole('EMPLOYEE');
    expect(() => assertMasterAdminExecution()).toThrow();
    expect(() => assertSuperAdminExecution()).toThrow();

    setSessionRole('ADMIN');
    expect(() => assertMasterAdminExecution()).not.toThrow();
    expect(() => assertSuperAdminExecution()).toThrow();

    setSessionRole('SUPER_ADMIN');
    expect(() => assertSuperAdminExecution()).not.toThrow();
  });

  it('maintains EN and MR key parity for masters.teamRole and masters.teamPermissions', () => {
    const flattenKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? flattenKeys(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`]
      );

    expect(flattenKeys(en.masters.teamRole).sort()).toEqual(
      flattenKeys(mr.masters.teamRole).sort()
    );
    expect(flattenKeys(en.masters.teamPermissions).sort()).toEqual(
      flattenKeys(mr.masters.teamPermissions).sort()
    );
  });
});
