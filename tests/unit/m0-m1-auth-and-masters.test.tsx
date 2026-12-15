import {
  buildMasterQueryParams,
  unwrapApiResponse,
  unwrapPagedResult,
} from '@/core/api/backendEnvelope';
import { AppError } from '@/core/errors/AppError';
import {
  isAuthorizedMasterAdmin,
  isAuthorizedSuperAdmin,
  mapBackendUserToUnifiedProfile,
  UserSummaryDto,
} from '@/contracts/backendAuth';
import { validateUnifiedUserProfile } from '@/contracts/unifiedProfile';
import {
  activeFilterToQueryParam,
  createDepartmentFormSchema,
  createDivisionFormSchema,
  createMunicipalCorporationFormSchema,
  zodFormResolver,
} from '@/contracts/masters';
import { queryKeys } from '@/core/query/keys';
import { canAccessRoute } from '@/navigation/navigationRegistry';
import { authRepository } from '@/features/auth/repositories/auth.repository';
import { mastersRepository } from '@/features/masters/repositories/masters.repository';
import { apiClient } from '@/core/api/client';
import { secureStorage } from '@/core/storage/secureStorage';
import { useSessionStore } from '@/engines/session/session.service';
import { i18n, useLanguageStore } from '@/i18n';
import enJson from '@/i18n/en.json';
import mrJson from '@/i18n/mr.json';

describe('M0 & M1 — Backend Envelope, Real Auth, Super Admin Guards & Organisation Masters', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useLanguageStore.getState().setLanguage('en');
    useSessionStore.setState({
      isAuthenticated: false,
      sessionSource: null,
      accountId: '',
      employeeId: '',
      organisationId: '',
      roleAssignments: [],
      capabilities: [],
    });
  });

  describe('M0: Backend Envelope & Query Params', () => {
    it('unwraps valid ApiResponse<T> and throws AppError on envelope failure', () => {
      const ok = unwrapApiResponse<{ id: number }>({
        success: true,
        statusCode: 200,
        data: { id: 42 },
      });
      expect(ok.id).toBe(42);

      try {
        unwrapApiResponse({
          success: false,
          statusCode: 400,
          message: "Division with code 'KON' already exists.",
          errors: ["Division with code 'KON' already exists."],
        });
        fail('Expected unwrapApiResponse to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(AppError);
        expect((err as AppError).kind).toBe('duplicate');
      }
    });

    it('distinguishes valid empty PagedResult from invalid responses', () => {
      const empty = unwrapPagedResult<{ id: number }>({
        success: true,
        statusCode: 200,
        data: {
          items: [],
          totalCount: 0,
          pageNumber: 1,
          pageSize: 20,
          totalPages: 0,
          hasPreviousPage: false,
          hasNextPage: false,
        },
      });
      expect(empty.items).toEqual([]);
      expect(empty.totalCount).toBe(0);

      expect(() =>
        unwrapPagedResult({
          success: true,
          statusCode: 200,
          data: { totalCount: 5 },
        })
      ).toThrow(AppError);
    });

    it('serializes BaseQueryParameters including isActive=null as empty string', () => {
      expect(activeFilterToQueryParam('active')).toBe(true);
      expect(activeFilterToQueryParam('inactive')).toBe(false);
      expect(activeFilterToQueryParam('all')).toBeNull();

      expect(
        buildMasterQueryParams(
          {
            pageNumber: 2,
            pageSize: 20,
            searchTerm: '  Konkan ',
            isActive: null,
          },
          { divisionId: 3 }
        )
      ).toEqual({
        pageNumber: 2,
        pageSize: 20,
        searchTerm: 'Konkan',
        isActive: '',
        divisionId: 3,
      });
    });
  });

  describe('M0: Real Auth & Super Admin Access Guards', () => {
    it('calls /api/Auth/send-otp, /api/Auth/verify-otp, /api/Auth/me, /api/Auth/permissions, and /api/Auth/revoke-token', async () => {
      const postSpy = jest
        .spyOn(apiClient, 'post')
        .mockResolvedValueOnce({
          success: true,
          statusCode: 200,
          data: { mobileNo: '9822012345', expiresInSeconds: 300, message: 'Sent' },
        })
        .mockResolvedValueOnce({
          success: true,
          statusCode: 200,
          data: {
            token: 'jwt-real-token',
            tokenType: 'Bearer',
            expiresAt: '2026-12-31T00:00:00Z',
            refreshToken: 'refresh-real-token',
            refreshTokenExpiresAt: '2027-01-31T00:00:00Z',
            user: {
              id: 1,
              employeeCode: 'SA-001',
              fullName: 'System Super Admin',
              mobileNo: '9822012345',
              role: 'SUPER_ADMIN',
              divisionId: 1,
              sourceSystem: 'LOCAL',
              activeCompanies: ['SCPL'],
              permissions: [],
              teams: [],
            },
            permissions: [],
          },
        })
        .mockResolvedValueOnce({
          success: true,
          statusCode: 200,
          data: null,
        });

      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          success: true,
          statusCode: 200,
          data: {
            id: 1,
            employeeCode: 'SA-001',
            fullName: 'System Super Admin',
            mobileNo: '9822012345',
            role: 'SUPER_ADMIN',
            divisionId: 1,
            sourceSystem: 'LOCAL',
            activeCompanies: ['SCPL'],
            permissions: [],
            teams: [],
          } satisfies UserSummaryDto,
        })
        .mockResolvedValueOnce({
          success: true,
          statusCode: 200,
          data: [
            {
              screenCode: 'DIVISIONS',
              screenName: 'Divisions',
              module: 'MASTERS',
              routePath: '/masters/divisions',
              displayOrder: 1,
              canView: true,
              canCreate: true,
              canEdit: true,
              canDelete: true,
              canExport: false,
            },
          ],
        });

      await authRepository.requestOtp('9822012345');
      expect(postSpy).toHaveBeenNthCalledWith(1, '/api/Auth/send-otp', {
        mobileNo: '9822012345',
      });

      const login = await authRepository.verifyOtp('9822012345', '123456', 'dev-uuid');
      expect(login.token).toBe('jwt-real-token');
      expect(postSpy).toHaveBeenNthCalledWith(2, '/api/Auth/verify-otp', {
        mobileNo: '9822012345',
        otp: '123456',
        deviceUuid: 'dev-uuid',
        appVersion: expect.any(String),
      });

      const profile = await authRepository.fetchProfileWithToken('jwt-real-token');
      expect(getSpy).toHaveBeenNthCalledWith(1, '/api/Auth/me', {
        headers: { Authorization: 'Bearer jwt-real-token' },
      });
      expect(getSpy).toHaveBeenNthCalledWith(2, '/api/Auth/permissions', {
        headers: { Authorization: 'Bearer jwt-real-token' },
      });
      expect(profile.roleAssignments[0].roleCode).toBe('SUPER_ADMIN');
      expect(profile.effectiveCapabilities).toContain('screen.divisions.view');
      expect(profile.effectiveCapabilities).toContain('screen.divisions.create');
      expect(profile.effectiveCapabilities).not.toContain('masters.super_admin');

      // M1-F02: Missing organisation identity must fail closed without fabricating 'SCIPL'
      const missingOrg = mapBackendUserToUnifiedProfile({
        id: 2,
        employeeCode: 'SA-002',
        fullName: 'No Org User',
        mobileNo: '9822012346',
        role: 'SUPER_ADMIN',
        divisionId: 1,
        sourceSystem: '',
        activeCompanies: [],
        permissions: [],
        teams: [],
      });
      expect(missingOrg.organisationId).toBe('');
      expect(() => validateUnifiedUserProfile(missingOrg)).toThrow();

      await authRepository.revokeToken('refresh-real-token');
      expect(postSpy).toHaveBeenNthCalledWith(3, '/api/Auth/revoke-token', {
        refreshToken: 'refresh-real-token',
      });
    });

    it('persists a stable per-install deviceUuid across credential clears and uses it in verifyOtp', async () => {
      await secureStorage.clearAll();
      const firstUuid = await secureStorage.getOrCreateDeviceUuid();
      expect(firstUuid).toMatch(/^[0-9a-f-]{16,}$/i);

      await secureStorage.clearCredentials();
      const secondUuid = await secureStorage.getOrCreateDeviceUuid();
      expect(secondUuid).toBe(firstUuid);

      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        success: true,
        statusCode: 200,
        message: 'Authenticated',
        data: {
          token: 'jwt-real-token',
          tokenType: 'Bearer',
          expiresAt: '2026-12-31T00:00:00Z',
          refreshToken: 'refresh-real-token',
          refreshTokenExpiresAt: '2027-01-31T00:00:00Z',
          user: {
            id: 1,
            employeeCode: 'SA-001',
            fullName: 'Test User',
            mobileNo: '9822012345',
            role: 'EMPLOYEE',
            divisionId: 1,
            sourceSystem: 'SCPL',
            activeCompanies: ['SCPL'],
            permissions: [],
            teams: [],
          },
          permissions: [],
        },
        errors: [],
        timestamp: '2026-12-15T00:00:00Z',
      });

      await authRepository.verifyOtp('9822012345', '123456');
      expect(postSpy).toHaveBeenCalledWith('/api/Auth/verify-otp', {
        mobileNo: '9822012345',
        otp: '123456',
        deviceUuid: firstUuid,
        appVersion: expect.any(String),
      });
    });

    it('allows Masters routes only for real SUPER_ADMIN and rejects EMPLOYEE or unauthenticated source', () => {
      expect(
        canAccessRoute('MastersHub', {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: 'real',
          isSuperAdmin: true,
          canSee: () => true,
          canAccess: () => true,
        })
      ).toBe(true);

      expect(
        canAccessRoute('DivisionMaster', {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: null,
          isSuperAdmin: false,
          canSee: () => true,
          canAccess: () => true,
        })
      ).toBe(false);

      const employeeProfile = mapBackendUserToUnifiedProfile({
        id: 22,
        employeeCode: 'EMP-22',
        fullName: 'Regular Employee',
        mobileNo: '9800000000',
        role: 'EMPLOYEE',
        divisionId: 1,
        sourceSystem: 'LOCAL',
        activeCompanies: ['SCPL'],
        permissions: [],
        teams: [],
      });

      expect(
        isAuthorizedMasterAdmin({
          isAuthenticated: true,
          sessionSource: 'real',
          roleAssignments: [
            {
              roleId: 'ADMIN',
              roleCode: 'ADMIN',
              scopeType: 'organisation',
              scopeId: 'SCPL',
              capabilities: [],
            },
          ],
        })
      ).toBe(true);

      expect(
        isAuthorizedSuperAdmin({
          isAuthenticated: true,
          sessionSource: 'real',
          roleAssignments: employeeProfile.roleAssignments,
          capabilities: employeeProfile.effectiveCapabilities,
        })
      ).toBe(false);

      // Verify live /api/Auth/me "role": "Super Admin" + seeded ScreenCodes work directly
      const liveSuperAdminProfile = mapBackendUserToUnifiedProfile({
        id: 2,
        employeeCode: 'SCPL26012516',
        fullName: 'ASHUTOSH SANTOSH CHIKHALKAR',
        mobileNo: '7385726720',
        role: 'Super Admin',
        divisionId: 4,
        sourceSystem: 'LOCAL',
        activeCompanies: ['SCPL'],
        permissions: [
          {
            screenCode: 'TASKS_PROJECTS',
            screenName: 'Tasks & Projects',
            module: 'OPERATIONS',
            routePath: '/tasks',
            displayOrder: 2,
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            canExport: true,
          },
          {
            screenCode: 'SECURITY_RBAC',
            screenName: 'Security & RBAC',
            module: 'ADMIN',
            routePath: '/security',
            displayOrder: 9,
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            canExport: true,
          },
        ],
        teams: [],
      });

      expect(
        isAuthorizedSuperAdmin({
          isAuthenticated: true,
          sessionSource: 'real',
          roleAssignments: liveSuperAdminProfile.roleAssignments,
        })
      ).toBe(true);
      expect(liveSuperAdminProfile.effectiveCapabilities).toContain('tasks.read');
      expect(liveSuperAdminProfile.effectiveCapabilities).toContain('roles.manage');

      expect(
        canAccessRoute('MunicipalCorporationMaster', {
          isAuthenticated: true,
          organisationId: 'SCPL',
          sessionSource: 'real',
          isSuperAdmin: false,
          canSee: (cap) => employeeProfile.effectiveCapabilities.includes(cap),
          canAccess: () => false,
        })
      ).toBe(false);
    });
  });

  describe('M1: Validation Schemas, Masters Repository & Query Keys', () => {
    it('enforces backend/SQL field constraints and zodFormResolver mapping', async () => {
      const divSchema = createDivisionFormSchema({
        nameRequired: 'nameRequired',
        nameMax: 'nameMax',
        codeRequired: 'codeRequired',
        codeMax: 'codeMax',
        cityRequired: 'cityRequired',
        cityMax: 'cityMax',
        orderInvalid: 'orderInvalid',
      });
      const resolver = zodFormResolver(divSchema);

      const invalid = await resolver({
        name: '',
        code: 'TOO_LONG_CODE_11',
        headquartersCity: '',
        displayOrder: 0,
      });
      expect(invalid.errors).toEqual({
        name: { type: 'too_small', message: 'nameRequired' },
        code: { type: 'too_big', message: 'codeMax' },
        headquartersCity: { type: 'too_small', message: 'cityRequired' },
      });

      const valid = await resolver({
        name: 'Konkan',
        code: 'KON',
        headquartersCity: 'Thane',
        displayOrder: 1,
      });
      expect(valid.errors).toEqual({});

      const deptSchema = createDepartmentFormSchema({
        codeRequired: 'codeRequired',
        codeMax: 'codeMax',
        nameRequired: 'nameRequired',
        nameMax: 'nameMax',
        descriptionMax: 'descriptionMax',
        ratioInvalid: 'ratioInvalid',
        orderInvalid: 'orderInvalid',
      });
      expect(
        deptSchema.safeParse({
          code: 'SURVEY',
          name: 'Survey',
          standardStaffRatio: 0.25,
          displayOrder: 1,
        }).success
      ).toBe(true);

      const mcSchema = createMunicipalCorporationFormSchema({
        divisionRequired: 'divisionRequired',
        nameRequired: 'nameRequired',
        nameMax: 'nameMax',
        shortCodeRequired: 'shortCodeRequired',
        shortCodeMax: 'shortCodeMax',
        districtRequired: 'districtRequired',
        districtMax: 'districtMax',
        addressMax: 'addressMax',
        gstMax: 'gstMax',
        panMax: 'panMax',
      });
      expect(
        mcSchema.safeParse({
          divisionId: 0,
          corporationName: 'TMC',
          shortCode: 'TMC',
          district: 'Thane',
        }).success
      ).toBe(false);
      expect(
        mcSchema.safeParse({
          divisionId: 1,
          corporationName: 'Thane Municipal Corporation',
          shortCode: 'TMC',
          district: 'Thane',
        }).success
      ).toBe(true);
    });

    it('routes Divisions, Departments, and MunicipalCorporations through real API endpoints', async () => {
      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockResolvedValue({
          success: true,
          statusCode: 200,
          data: {
            items: [],
            totalCount: 0,
            pageNumber: 1,
            pageSize: 20,
            totalPages: 0,
            hasPreviousPage: false,
            hasNextPage: false,
          },
        });
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
        success: true,
        statusCode: 201,
        data: { id: 1, name: 'Konkan', code: 'KON', headquartersCity: 'Thane', displayOrder: 1, isActive: true },
      });
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
        success: true,
        statusCode: 200,
        data: { id: 1, name: 'Konkan', code: 'KON', headquartersCity: 'Thane', displayOrder: 1, isActive: false },
      });
      const delSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({
        success: true,
        statusCode: 200,
        data: null,
      });

      await mastersRepository.listDivisions({ pageNumber: 1, pageSize: 20, isActive: null });
      expect(getSpy).toHaveBeenCalledWith('/api/Divisions', {
        params: { pageNumber: 1, pageSize: 20, isActive: '' },
        signal: undefined,
      });

      await mastersRepository.createDivision({
        name: 'Konkan',
        code: 'KON',
        headquartersCity: 'Thane',
        displayOrder: 1,
      });
      expect(postSpy).toHaveBeenCalledWith('/api/Divisions', {
        name: 'Konkan',
        code: 'KON',
        headquartersCity: 'Thane',
        displayOrder: 1,
      });

      await mastersRepository.updateDivision(1, { isActive: false });
      expect(putSpy).toHaveBeenCalledWith('/api/Divisions/1', { isActive: false });

      await mastersRepository.deleteDivision(1);
      expect(delSpy).toHaveBeenCalledWith('/api/Divisions/1');

      await mastersRepository.listDepartments({ pageNumber: 1, pageSize: 20, isActive: true });
      expect(getSpy).toHaveBeenCalledWith('/api/Departments', {
        params: { pageNumber: 1, pageSize: 20, isActive: true },
        signal: undefined,
      });

      await mastersRepository.listMunicipalCorporations({
        pageNumber: 1,
        pageSize: 20,
        isActive: true,
        divisionId: 2,
      });
      expect(getSpy).toHaveBeenCalledWith('/api/MunicipalCorporations', {
        params: { pageNumber: 1, pageSize: 20, isActive: true, divisionId: 2 },
        signal: undefined,
      });
    });

    it('scopes master query keys by organisation, account, permissionGeneration, and filters', () => {
      const k1 = queryKeys.mastersList('SCPL', '1', 1, 'municipalCorporations', {
        pageNumber: 1,
        divisionId: 2,
      });
      const k2 = queryKeys.mastersList('SCPL', '1', 2, 'municipalCorporations', {
        pageNumber: 1,
        divisionId: 2,
      });
      expect(k1).not.toEqual(k2);
    });

    it('maintains 100% EN/MR key parity for masters.* and switches language cleanly', () => {
      const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
        Object.entries(obj).flatMap(([k, v]) => {
          const path = prefix ? `${prefix}.${k}` : k;
          if (v && typeof v === 'object' && !Array.isArray(v)) {
            return collectKeys(v as Record<string, unknown>, path);
          }
          return [path];
        });

      const enKeys = collectKeys(enJson.masters as Record<string, unknown>).sort();
      const mrKeys = collectKeys(mrJson.masters as Record<string, unknown>).sort();
      expect(enKeys).toEqual(mrKeys);

      useLanguageStore.getState().setLanguage('mr');
      expect(i18n.t('masters.division.title')).toBe('विभाग मास्टर');
      useLanguageStore.getState().setLanguage('en');
      expect(i18n.t('masters.division.title')).toBe('Division Master');
    });
  });
});
