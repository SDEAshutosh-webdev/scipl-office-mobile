import type { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import type { ScopedRoleAssignment } from '@/core/auth/authorization';

/**
 * Exact camelCase JSON DTOs matching DirectorDashboard-BackEnd/src/TaskApp.Application/DTOs/Auth/
 */
export interface SendOtpRequestDto {
  mobileNo: string;
}

export interface SendOtpResponseDto {
  mobileNo: string;
  expiresInSeconds: number;
  message: string;
  devOtp?: string | null;
}

export interface VerifyOtpRequestDto {
  mobileNo: string;
  otp: string;
  deviceUuid?: string;
  appVersion?: string;
}

export interface RefreshTokenRequestDto {
  refreshToken: string;
  deviceUuid?: string;
  appVersion?: string;
}

export interface RevokeTokenRequestDto {
  refreshToken: string;
}

export interface ScreenPermissionDto {
  screenCode: string;
  screenName: string;
  module: string;
  routePath: string;
  displayOrder: number;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}

export interface UserTeamSummaryDto {
  teamId: number;
  teamCode: string;
  teamName: string;
  roleCode: string;
  roleName: string;
  isLead: boolean;
  isManager: boolean;
}

export interface UserSummaryDto {
  id: number;
  employeeCode: string;
  fullName: string;
  email?: string | null;
  mobileNo: string;
  role: string;
  divisionId: number;
  sourceSystem: string;
  currentDepartment?: string | null;
  currentProject?: string | null;
  activeCompanies: string[];
  permissions: ScreenPermissionDto[];
  teams: UserTeamSummaryDto[];
}

export interface LoginResponseDto {
  token: string;
  tokenType: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: UserSummaryDto;
  permissions: ScreenPermissionDto[];
}

export const SUPER_ADMIN_ROLE_CODE = 'SUPER_ADMIN';

/**
 * Maps backend `ScreenPermissionDto[]` into granular frontend capability keys.
 * Only server-granted flags produce capabilities.
 */
export function mapScreenPermissionsToCapabilities(
  permissions: readonly ScreenPermissionDto[],
  roleCode?: string
): string[] {
  const caps = new Set<string>();

  for (const perm of permissions) {
    const code = perm.screenCode?.trim().toLowerCase();
    if (!code) {
      continue;
    }
    if (perm.canView) caps.add(`screen.${code}.view`);
    if (perm.canCreate) caps.add(`screen.${code}.create`);
    if (perm.canEdit) caps.add(`screen.${code}.edit`);
    if (perm.canDelete) caps.add(`screen.${code}.delete`);
    if (perm.canExport) caps.add(`screen.${code}.export`);

    // Map known backend screen/module codes to existing navigation capabilities when explicitly granted
    if (perm.module?.toUpperCase() === 'TASKS' && perm.canView) {
      caps.add('tasks.read');
    }
    if (perm.module?.toUpperCase() === 'ATTENDANCE' && perm.canView) {
      caps.add('attendance.view');
    }
    if (perm.module?.toUpperCase() === 'MASTERS' && perm.canView) {
      caps.add('masters.view');
    }
  }

  // SUPER_ADMIN role from server grants Super Admin Masters access capability
  if (roleCode?.trim().toUpperCase() === SUPER_ADMIN_ROLE_CODE) {
    caps.add('masters.super_admin');
    caps.add('masters.view');
    caps.add('masters.divisions.view');
    caps.add('masters.divisions.create');
    caps.add('masters.divisions.edit');
    caps.add('masters.divisions.delete');
    caps.add('masters.departments.view');
    caps.add('masters.departments.create');
    caps.add('masters.departments.edit');
    caps.add('masters.departments.delete');
    caps.add('masters.municipal_corporations.view');
    caps.add('masters.municipal_corporations.create');
    caps.add('masters.municipal_corporations.edit');
    caps.add('masters.municipal_corporations.delete');
  }

  return Array.from(caps);
}

/**
 * Maps `UserSummaryDto` + `ScreenPermissionDto[]` from `/api/Auth/me` and `/api/Auth/permissions`
 * into the existing `UnifiedUserProfile` contract without inventing fake roles or memberships.
 */
export function mapBackendUserToUnifiedProfile(
  user: UserSummaryDto,
  explicitPermissions?: readonly ScreenPermissionDto[]
): UnifiedUserProfile {
  const permissions =
    explicitPermissions && explicitPermissions.length > 0
      ? explicitPermissions
      : user.permissions ?? [];

  const organisationId = user.activeCompanies?.[0] || user.sourceSystem || 'SCIPL';
  const roleCode = user.role?.trim() || 'EMPLOYEE';
  const capabilities = mapScreenPermissionsToCapabilities(permissions, roleCode);

  const primaryAssignment: ScopedRoleAssignment = {
    roleId: roleCode,
    roleCode,
    roleName: roleCode,
    scopeType: 'organisation',
    scopeId: organisationId,
    capabilities,
  };

  const divisionIds = user.divisionId > 0 ? [String(user.divisionId)] : [];
  const teamIds = (user.teams ?? []).map((t) => String(t.teamId));

  return {
    accountId: String(user.id),
    employeeId: user.employeeCode || String(user.id),
    organisationId,
    displayName: user.fullName || user.employeeCode || String(user.id),
    email: user.email ?? undefined,
    phone: user.mobileNo,
    designation: roleCode,
    roleAssignments: [primaryAssignment],
    memberships: {
      organisationId,
      divisionIds,
      teamIds,
      projectIds: [],
    },
    effectiveCapabilities: capabilities,
    permissionVersion: 'backend-v1',
  };
}

/**
 * Authoritative Super Admin check against the active session's server-issued role & source.
 * Development-only mock sessions (`sessionSource === 'dev_mock'`) never grant real Super Admin privileges.
 */
export function isAuthorizedSuperAdmin(params: {
  isAuthenticated: boolean;
  sessionSource: 'real' | 'dev_mock' | null;
  roleAssignments: readonly ScopedRoleAssignment[];
  capabilities: readonly string[];
}): boolean {
  if (!params.isAuthenticated || params.sessionSource !== 'real') {
    return false;
  }
  const hasSuperAdminRole = params.roleAssignments.some(
    (r) => r.roleCode.trim().toUpperCase() === SUPER_ADMIN_ROLE_CODE
  );
  return hasSuperAdminRole && params.capabilities.includes('masters.super_admin');
}
