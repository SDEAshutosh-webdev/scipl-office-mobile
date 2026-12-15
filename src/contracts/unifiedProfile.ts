import { z } from 'zod';
import type { ScreenPermissionDto } from '@/contracts/backendAuth';
import type {
  OrganisationalMemberships,
  ScopeType,
  ScopedRoleAssignment,
} from '@/core/auth/authorization';

export interface UnifiedUserProfile {
  accountId: string;
  employeeId: string;
  organisationId: string;
  displayName: string;
  email?: string;
  phone?: string;
  designation?: string;
  avatarUrl?: string;
  roleAssignments: ScopedRoleAssignment[];
  memberships: OrganisationalMemberships;
  effectiveCapabilities: string[];
  screenPermissions?: ScreenPermissionDto[];
  activeCompanies?: string[];
  permissionVersion: string;
  dashboardWidgets?: string[];
}

const scopeTypeSchema = z.enum(['organisation', 'division', 'team', 'project', 'self']);

export const scopedRoleAssignmentSchema = z.object({
  roleId: z.string().min(1),
  roleCode: z.string().min(1),
  roleName: z.string().optional(),
  scopeType: scopeTypeSchema,
  scopeId: z.string().min(1),
  capabilities: z.array(z.string().min(1)),
});

export const organisationalMembershipsSchema = z.object({
  organisationId: z.string().min(1),
  divisionIds: z.array(z.string().min(1)),
  teamIds: z.array(z.string().min(1)),
  projectIds: z.array(z.string().min(1)),
});

export const screenPermissionDtoSchema = z.object({
  screenCode: z.string().min(1),
  screenName: z.string(),
  module: z.string(),
  routePath: z.string(),
  displayOrder: z.number(),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canExport: z.boolean(),
});

export const unifiedUserProfileSchema = z
  .object({
    accountId: z.string().min(1),
    employeeId: z.string().min(1),
    organisationId: z.string().min(1),
    displayName: z.string().min(1),
    email: z.string().optional(),
    phone: z.string().optional(),
    designation: z.string().optional(),
    avatarUrl: z.string().optional(),
    roleAssignments: z.array(scopedRoleAssignmentSchema),
    memberships: organisationalMembershipsSchema,
    effectiveCapabilities: z.array(z.string().min(1)),
    screenPermissions: z.array(screenPermissionDtoSchema).optional(),
    activeCompanies: z.array(z.string()).optional(),
    permissionVersion: z.string().min(1),
    dashboardWidgets: z.array(z.string()).optional(),
  })
  .refine((data) => data.memberships.organisationId === data.organisationId, {
    message: 'memberships.organisationId must match profile organisationId',
    path: ['memberships', 'organisationId'],
  });

export function validateUnifiedUserProfile(raw: unknown): UnifiedUserProfile {
  const parsed = unifiedUserProfileSchema.parse(raw);
  return {
    ...parsed,
    roleAssignments: parsed.roleAssignments.map((r) => ({
      ...r,
      scopeType: r.scopeType as ScopeType,
    })),
  };
}
