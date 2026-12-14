import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import {
  createRoleFormSchema,
  createScreenFormSchema,
  RESERVED_SCREEN_CODES,
  roleDtoSchema,
  rolePermissionMatrixDtoSchema,
  screenDtoSchema,
} from '@/contracts/rbac';
import { rbacRepository } from '@/features/masters/repositories/rbac.repository';
import {
  buildPermissionDraftMap,
  computeChangedPermissions,
  isSuperAdminViewLocked,
} from '@/features/masters/screens/RoleScreenPermissionsScreen';
import {
  assertMasterAdminExecution,
  assertSuperAdminExecution,
} from '@/features/masters/hooks/executionAuthGuard';
import { useSessionStore } from '@/engines/session/session.service';
import { canAccessRoute } from '@/navigation/navigationRegistry';
import { i18n, useLanguageStore } from '@/i18n';
import enJson from '@/i18n/en.json';
import mrJson from '@/i18n/mr.json';

describe('M2 — Roles, Screens, and Role-Screen Permission Management', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useLanguageStore.getState().setLanguage('en');
  });

  it('routes /api/Roles, /api/Screens, and /api/RoleScreenPermissions through central apiClient', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 1,
              roleTier: 0,
              roleCode: 'SUPER_ADMIN',
              roleName: 'Super Admin',
              isSystemRole: true,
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
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: {
          items: [
            {
              id: 10,
              screenCode: 'DASHBOARD',
              screenName: 'Dashboard',
              module: 'CORE',
              routePath: '/dashboard',
              displayOrder: 1,
              isActive: true,
            },
          ],
          totalCount: 1,
          pageNumber: 1,
          pageSize: 25,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      })
      .mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        data: [
          {
            roleId: 1,
            roleCode: 'SUPER_ADMIN',
            roleName: 'Super Admin',
            roleTier: 0,
            permissions: [],
          },
        ],
      });

    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        roleId: 2,
        roleCode: 'ADMIN',
        roleName: 'Admin',
        roleTier: 1,
        permissions: [],
      },
    });

    const roles = await rbacRepository.listRoles({ pageNumber: 1, pageSize: 20, isSystemRole: true });
    expect(roles.items[0].roleCode).toBe('SUPER_ADMIN');
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/Roles', {
      params: { pageNumber: 1, pageSize: 20, isSystemRole: true },
      signal: undefined,
    });

    const screens = await rbacRepository.listScreens({ pageNumber: 1, pageSize: 25, module: 'CORE' });
    expect(screens.items[0].screenCode).toBe('DASHBOARD');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/Screens', {
      params: { pageNumber: 1, pageSize: 25, module: 'CORE' },
      signal: undefined,
    });

    const matrix = await rbacRepository.getPermissionMatrix();
    expect(matrix).toHaveLength(1);
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/RoleScreenPermissions/matrix', {
      signal: undefined,
    });

    await rbacRepository.updateRolePermissions(2, {
      permissions: [
        {
          screenId: 10,
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canExport: false,
        },
      ],
    });
    expect(putSpy).toHaveBeenCalledWith('/api/RoleScreenPermissions/roles/2', {
      permissions: [
        {
          screenId: 10,
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canExport: false,
        },
      ],
    });
  });

  it('enforces M2 route guards: ADMIN can read Role/Screen Masters but only SUPER_ADMIN can access RoleScreenPermissions', () => {
    const adminSnapshot = {
      isAuthenticated: true,
      organisationId: 'SCPL',
      sessionSource: 'real' as const,
      isMasterAdmin: true,
      isSuperAdmin: false,
      canSee: () => false,
      canAccess: () => false,
    };

    expect(canAccessRoute('RoleMaster', adminSnapshot)).toBe(true);
    expect(canAccessRoute('ScreenMaster', adminSnapshot)).toBe(true);
    expect(canAccessRoute('RoleScreenPermissions', adminSnapshot)).toBe(false);

    const superAdminSnapshot = {
      ...adminSnapshot,
      isSuperAdmin: true,
    };
    expect(canAccessRoute('RoleScreenPermissions', superAdminSnapshot)).toBe(true);

    const unauthenticatedSnapshot = {
      ...superAdminSnapshot,
      sessionSource: null,
    };
    expect(canAccessRoute('RoleMaster', unauthenticatedSnapshot)).toBe(false);
    expect(canAccessRoute('RoleScreenPermissions', unauthenticatedSnapshot)).toBe(false);
  });

  it('validates Role and Screen schemas against backend DTO constraints and identifies reserved screens', () => {
    const roleSchema = createRoleFormSchema({
      codeRequired: 'codeRequired',
      codeMax: 'codeMax',
      nameRequired: 'nameRequired',
      nameMax: 'nameMax',
      descriptionMax: 'descriptionMax',
      tierInvalid: 'tierInvalid',
    });

    expect(
      roleSchema.safeParse({ roleTier: 11, roleCode: 'AUDITOR', roleName: 'Auditor' }).success
    ).toBe(false);
    expect(
      roleSchema.safeParse({ roleTier: 3, roleCode: 'AUDITOR', roleName: 'Auditor' }).success
    ).toBe(true);

    const screenSchema = createScreenFormSchema({
      codeRequired: 'codeRequired',
      codeMax: 'codeMax',
      nameRequired: 'nameRequired',
      nameMax: 'nameMax',
      moduleRequired: 'moduleRequired',
      moduleMax: 'moduleMax',
      routeRequired: 'routeRequired',
      routeMax: 'routeMax',
      orderInvalid: 'orderInvalid',
    });

    expect(
      screenSchema.safeParse({
        screenCode: 'CUSTOM_REPORT',
        screenName: 'Custom Report',
        module: 'ANALYTICS',
        routePath: '',
        displayOrder: 10,
      }).success
    ).toBe(false);
    expect(
      screenSchema.safeParse({
        screenCode: 'CUSTOM_REPORT',
        screenName: 'Custom Report',
        module: 'ANALYTICS',
        routePath: '/analytics/custom',
        displayOrder: 10,
      }).success
    ).toBe(true);

    expect(RESERVED_SCREEN_CODES.has('SECURITY_RBAC')).toBe(true);
    expect(RESERVED_SCREEN_CODES.has('CUSTOM_REPORT')).toBe(false);
  });

  it('scopes RBAC query keys by organisation, userId, and permissionGeneration', () => {
    const k1 = queryKeys.rbacMatrix('SCPL', '1', 1);
    const k2 = queryKeys.rbacMatrix('SCPL', '1', 2);
    expect(k1).not.toEqual(k2);
  });

  it('maintains 100% EN/MR key parity for role, screen, and permissions namespaces', () => {
    const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) => {
        const path = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          return collectKeys(v as Record<string, unknown>, path);
        }
        return [path];
      });

    for (const ns of ['role', 'screen', 'permissions'] as const) {
      const enKeys = collectKeys(
        (enJson.masters as Record<string, Record<string, unknown>>)[ns]
      ).sort();
      const mrKeys = collectKeys(
        (mrJson.masters as Record<string, Record<string, unknown>>)[ns]
      ).sort();
      expect(enKeys).toEqual(mrKeys);
    }

    useLanguageStore.getState().setLanguage('mr');
    expect(i18n.t('masters.permissions.flags.view')).toBe('पाहणे');
    expect(i18n.t('masters.permissions.flags.create')).toBe('नवीन नोंद');
    expect(i18n.t('masters.permissions.flags.edit')).toBe('बदल करणे');
    expect(i18n.t('masters.permissions.flags.delete')).toBe('हटवणे');
    expect(i18n.t('masters.permissions.flags.export')).toBe('निर्यात');
  });

  it('Gate A: computeChangedPermissions returns only modified rows and isSuperAdminViewLocked allows granting false->true', () => {
    const serverPerms = [
      {
        id: 1,
        roleId: 1,
        roleCode: 'SUPER_ADMIN',
        roleName: 'Super Admin',
        screenId: 10,
        screenCode: 'DASHBOARD',
        screenName: 'Dashboard',
        module: 'CORE',
        routePath: '/dashboard',
        displayOrder: 1,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canExport: true,
        isActive: true,
      },
      {
        id: 2,
        roleId: 1,
        roleCode: 'SUPER_ADMIN',
        roleName: 'Super Admin',
        screenId: 11,
        screenCode: 'NEW_SCREEN',
        screenName: 'New Screen',
        module: 'OPERATIONS',
        routePath: '/new',
        displayOrder: 2,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canExport: false,
        isActive: true,
      },
    ];

    expect(isSuperAdminViewLocked('SUPER_ADMIN', true)).toBe(true);
    expect(isSuperAdminViewLocked('SUPER_ADMIN', false)).toBe(false);
    expect(isSuperAdminViewLocked('ADMIN', true)).toBe(false);

    const draft = buildPermissionDraftMap(serverPerms);
    expect(computeChangedPermissions(serverPerms, draft)).toHaveLength(0);

    draft[11] = { ...draft[11], canView: true };
    const changed = computeChangedPermissions(serverPerms, draft);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toEqual(
      expect.objectContaining({ screenId: 11, canView: true, canCreate: false })
    );
  });

  it('Gate A: Zod runtime schemas reject malformed Role, Screen, and Matrix responses', () => {
    expect(() => roleDtoSchema.parse({ id: 0, roleCode: '' })).toThrow();
    expect(() => screenDtoSchema.parse({ id: 1, screenCode: 'X' })).toThrow();
    expect(() =>
      rolePermissionMatrixDtoSchema.parse({
        roleId: 1,
        roleCode: 'ADMIN',
        roleName: 'Admin',
        roleTier: 1,
        permissions: [{ screenId: 1, canView: 'yes' }],
      })
    ).toThrow();
  });

  it('Gate A: executionAuthGuard blocks unauthorized and non-real sessions at execution time', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: null,
      organisationId: 'org-dev-01',
      roleAssignments: [
        {
          roleId: 'SUPER_ADMIN',
          roleCode: 'SUPER_ADMIN',
          scopeType: 'organisation',
          scopeId: 'org-dev-01',
          capabilities: [],
        },
      ],
    });
    expect(() => assertSuperAdminExecution()).toThrow();
    expect(() => assertMasterAdminExecution()).toThrow();

    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      organisationId: 'SCPL',
      roleAssignments: [
        {
          roleId: 'ADMIN',
          roleCode: 'ADMIN',
          scopeType: 'organisation',
          scopeId: 'SCPL',
          capabilities: [],
        },
      ],
    });
    expect(() => assertMasterAdminExecution()).not.toThrow();
    expect(() => assertSuperAdminExecution()).toThrow();
  });
});
