import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

// ============================================================================
// Team Member Roles (/api/TeamMemberRoles)
// ============================================================================

export const teamMemberRoleDtoSchema = z.object({
  id: z.number(),
  roleCode: z.string(),
  roleName: z.string(),
  description: z.string().nullable().optional(),
  colorHex: z.string(),
  displayOrder: z.number(),
  isActive: z.boolean(),
});

export type TeamMemberRoleDto = z.infer<typeof teamMemberRoleDtoSchema>;

export interface CreateTeamMemberRoleDto {
  roleCode: string;
  roleName: string;
  description?: string | null;
  colorHex?: string;
  displayOrder?: number;
}

export interface UpdateTeamMemberRoleDto {
  roleCode?: string;
  roleName?: string;
  description?: string | null;
  colorHex?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export type TeamMemberRoleQueryParams = BaseQueryParameters;

export interface TeamMemberRoleValidationMessages {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  descriptionMax: string;
  colorInvalid: string;
  displayOrderInvalid: string;
}

export function createTeamMemberRoleFormSchema(
  messages: TeamMemberRoleValidationMessages
) {
  return z.object({
    roleCode: z
      .string()
      .trim()
      .min(1, messages.codeRequired)
      .max(30, messages.codeMax),
    roleName: z
      .string()
      .trim()
      .min(1, messages.nameRequired)
      .max(100, messages.nameMax),
    description: z
      .string()
      .trim()
      .max(300, messages.descriptionMax)
      .optional()
      .or(z.literal('')),
    colorHex: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, messages.colorInvalid)
      .max(10, messages.colorInvalid),
    displayOrder: z
      .string()
      .trim()
      .refine((v) => {
        if (!v) return false;
        const n = Number(v);
        return Number.isInteger(n) && n >= 0 && n <= 9999;
      }, messages.displayOrderInvalid),
  });
}

// ============================================================================
// Task Management RBAC (/api/task-rbac)
// ============================================================================

export const teamRolePermissionDtoSchema = z.object({
  id: z.number(),
  teamMemberRoleId: z.number(),
  roleCode: z.string(),
  roleName: z.string(),
  subScreenCode: z.string(),
  subScreenName: z.string(),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canAssign: z.boolean(),
  canVerify: z.boolean(),
  canClose: z.boolean(),
  isActive: z.boolean(),
});

export type TeamRolePermissionDto = z.infer<typeof teamRolePermissionDtoSchema>;

export const teamRolePermissionMatrixDtoSchema = z.object({
  roleId: z.number(),
  roleCode: z.string(),
  roleName: z.string(),
  description: z.string().nullable().optional(),
  displayOrder: z.number(),
  permissions: z.array(teamRolePermissionDtoSchema),
});

export type TeamRolePermissionMatrixDto = z.infer<
  typeof teamRolePermissionMatrixDtoSchema
>;

export const squadRoleMasterDtoSchema = z.object({
  id: z.number(),
  roleCode: z.string(),
  displayName: z.string(),
  description: z.string().nullable().optional(),
  displayOrder: z.number(),
  badgeColor: z.string(),
  isActive: z.boolean(),
});

export type SquadRoleMasterDto = z.infer<typeof squadRoleMasterDtoSchema>;

export const taskSubScreenMasterDtoSchema = z.object({
  subScreenCode: z.string(),
  name: z.string(),
  routePath: z.string(),
  module: z.string(),
  supportedActions: z.array(z.string()),
});

export type TaskSubScreenMasterDto = z.infer<typeof taskSubScreenMasterDtoSchema>;

export interface TeamRolePermissionItemDto {
  subScreenCode: string;
  subScreenName: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canVerify: boolean;
  canClose: boolean;
  isActive?: boolean;
}

export interface UpdateTeamRolePermissionsDto {
  roleId: number;
  permissions: TeamRolePermissionItemDto[];
}

export interface SubScreenCapabilityItemDto {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canVerify: boolean;
  canClose: boolean;
  isActive?: boolean;
}

export interface SaveSquadRolePermissionsDto {
  squadRole?: string;
  permissions: Record<string, SubScreenCapabilityItemDto>;
}

export const subScreenCapabilityDtoSchema = z.object({
  subScreenCode: z.string(),
  subScreenName: z.string(),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canAssign: z.boolean(),
  canVerify: z.boolean(),
  canClose: z.boolean(),
});

export const effectiveTaskPermissionsDtoSchema = z.object({
  userId: z.number(),
  teamId: z.number().nullable().optional(),
  teamCode: z.string().nullable().optional(),
  teamName: z.string().nullable().optional(),
  squadRoles: z.array(z.string()),
  isGlobalAdminOrManager: z.boolean(),
  subScreens: z.record(z.string(), subScreenCapabilityDtoSchema),
});

export type EffectiveTaskPermissionsDto = z.infer<
  typeof effectiveTaskPermissionsDtoSchema
>;
