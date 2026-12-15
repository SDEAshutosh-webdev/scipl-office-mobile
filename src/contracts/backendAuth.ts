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
export const MASTER_ADMIN_ROLE_CODES = new Set(['SUPER_ADMIN', 'ADMIN']);

/**
 * Normalizes backend role names or codes (e.g., "Super Admin" -> "SUPER_ADMIN",
 * "Admin" -> "ADMIN") because `/api/Auth/me` returns `Roles.RoleName` while JWT
 * claims carry `Roles.RoleCode`.
 */
export function normalizeRoleIdentifier(role: string | undefined | null): string {
  if (!role) return '';
  return role.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

/**
 * A screen the user can only view is self-service; edit or export rights mean the
 * server granted them oversight of other people's records on that screen.
 */
function hasOversight(perm: ScreenPermissionDto): boolean {
  return perm.canView && (perm.canEdit || perm.canExport);
}

/**
 * Maps backend `ScreenPermissionDto[]` into granular frontend capability keys.
 * M1-F01: Never manufacture CRUD capability strings from role names on the frontend;
 * only server-issued ScreenPermissionDto flags produce capability entries.
 */
export function mapScreenPermissionsToCapabilities(
  permissions: readonly ScreenPermissionDto[]
): string[] {
  const caps = new Set<string>();

  for (const perm of permissions) {
    const rawCode = perm.screenCode?.trim().toUpperCase();
    const code = rawCode?.toLowerCase();
    const mod = perm.module?.trim().toUpperCase();
    if (!code) {
      continue;
    }
    if (perm.canView) caps.add(`screen.${code}.view`);
    if (perm.canCreate) caps.add(`screen.${code}.create`);
    if (perm.canEdit) caps.add(`screen.${code}.edit`);
    if (perm.canDelete) caps.add(`screen.${code}.delete`);
    if (perm.canExport) caps.add(`screen.${code}.export`);

    if (perm.canView) {
      if (rawCode === 'DASHBOARD' || rawCode === 'HOME' || rawCode === 'OVERVIEW' || mod === 'DASHBOARD') {
        caps.add('dashboard.view');
        if (hasOversight(perm)) caps.add('divisions.view');
      }
      if (mod === 'TASKS' || rawCode === 'TASKS' || rawCode === 'TASKS_PROJECTS' || rawCode === 'MY_TASKS') {
        caps.add('tasks.read');
      }
      if (rawCode === 'TASKS_PROJECTS') {
        caps.add('projects.view');
        if (perm.canCreate) {
          caps.add('tasks.create');
          caps.add('projects.create');
          // Employees hold the edit flag for their own tasks, so editing a project also needs create.
          if (perm.canEdit) caps.add('projects.edit');
        }
        if (perm.canDelete) caps.add('projects.delete');
      }
      if (mod === 'ATTENDANCE' || rawCode === 'ATTENDANCE' || rawCode === 'ATTENDANCE_PULSE') {
        caps.add('attendance.view');
        if (hasOversight(perm)) caps.add('attendance.read_scope');
      }
      if (rawCode === 'TEAMS_STAFF') {
        caps.add('employees.read');
        caps.add('teams.view');
        if (perm.canCreate) caps.add('teams.create');
        if (perm.canEdit) caps.add('teams.edit');
        if (perm.canDelete) caps.add('teams.delete');
      }
      if (rawCode === 'TEAMS' || mod === 'TEAMS') {
        caps.add('teams.view');
      }
      if (rawCode === 'PROJECTS' || mod === 'PROJECTS') {
        caps.add('projects.view');
      }
      if (rawCode === 'PEOPLE' || rawCode === 'EMPLOYEES' || rawCode === 'DIRECTORY' || mod === 'PEOPLE') {
        caps.add('employees.read');
      }
      if (rawCode === 'NOTIFICATIONS' || rawCode === 'ALERTS' || mod === 'NOTIFICATIONS') {
        caps.add('notifications.view');
      }
      if (rawCode === 'REPORTS' || rawCode === 'REPORTS_ANALYTICS' || mod === 'ANALYTICS' || mod === 'REPORTS') {
        caps.add('analytics.compare');
        caps.add('analytics.trends');
      }
      if (rawCode === 'FINANCE_BUDGET' || mod === 'FINANCE') {
        caps.add('finance.view');
        caps.add('finance.compare');
        caps.add('finance.trends');
      }
      if (rawCode === 'SECURITY_RBAC') {
        caps.add('roles.read');
        caps.add('masters.view');
        if (perm.canCreate || perm.canEdit || perm.canDelete) {
          caps.add('roles.manage');
        }
      }
      if (rawCode === 'USER_MANAGEMENT' && (perm.canCreate || perm.canEdit || perm.canDelete)) {
        caps.add('employees.manage');
      }
      if (rawCode === 'SYSTEM_CONFIG') {
        caps.add('masters.view');
        if (perm.canCreate || perm.canEdit || perm.canDelete) {
          caps.add('config.manage');
        }
      }
      if (mod === 'MASTERS' || rawCode === 'MASTERS' || rawCode === 'MASTERS_HUB') {
        caps.add('masters.view');
      }
      if (rawCode === 'PROFILE' || rawCode === 'SETTINGS' || mod === 'PROFILE') {
        caps.add('profile.view');
      }
    }
  }

  return Array.from(caps);
}

/**
 * Maps `UserSummaryDto` + `ScreenPermissionDto[]` from `/api/Auth/me` and `/api/Auth/permissions`
 * into `UnifiedUserProfile`.
 * M1-F02: No unsupported fallback organisation identity (such as `'SCIPL'`).
 * If neither `activeCompanies[0]` nor `sourceSystem` is present, `organisationId` stays `''`
 * so `validateUnifiedUserProfile` fails closed.
 */
export function mapBackendUserToUnifiedProfile(
  user: UserSummaryDto,
  explicitPermissions?: readonly ScreenPermissionDto[]
): UnifiedUserProfile {
  const permissions =
    explicitPermissions !== undefined
      ? explicitPermissions
      : user.permissions ?? [];

  const organisationId =
    user.activeCompanies?.find((c) => c.trim().length > 0)?.trim() ||
    user.sourceSystem?.trim() ||
    '';

  const roleCode = user.role?.trim() || '';
  const capabilities = mapScreenPermissionsToCapabilities(permissions);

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
    designation: roleCode || undefined,
    roleAssignments: roleCode ? [primaryAssignment] : [],
    memberships: {
      organisationId,
      divisionIds,
      teamIds,
      projectIds: [],
    },
    effectiveCapabilities: capabilities,
    screenPermissions: permissions.map((p) => ({ ...p })),
    activeCompanies: (user.activeCompanies ?? []).filter((c) => c.trim().length > 0),
    permissionVersion: 'backend-v1',
  };
}

/**
 * Authoritative Super Admin check against the active session's server-issued role & source.
 */
export function isAuthorizedSuperAdmin(params: {
  isAuthenticated: boolean;
  sessionSource: 'real' | null;
  roleAssignments: readonly ScopedRoleAssignment[];
  capabilities?: readonly string[];
}): boolean {
  if (!params.isAuthenticated || params.sessionSource !== 'real') {
    return false;
  }
  return params.roleAssignments.some(
    (r) => normalizeRoleIdentifier(r.roleCode) === SUPER_ADMIN_ROLE_CODE
  );
}

/**
 * B01: Both ADMIN and SUPER_ADMIN are permitted by DirectorDashboard-BackEnd
 * (`AuthPolicies.AdminOrSuperAdmin`) to manage Organisation Masters.
 */
export function isAuthorizedMasterAdmin(params: {
  isAuthenticated: boolean;
  sessionSource: 'real' | null;
  roleAssignments: readonly ScopedRoleAssignment[];
}): boolean {
  if (!params.isAuthenticated || params.sessionSource !== 'real') {
    return false;
  }
  return params.roleAssignments.some((r) =>
    MASTER_ADMIN_ROLE_CODES.has(normalizeRoleIdentifier(r.roleCode))
  );
}
