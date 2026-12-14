import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

// ============================================================================
// Role DTOs (DirectorDashboard-BackEnd: RbacMasterDtos.cs)
// ============================================================================

export interface RoleDto {
  id: number;
  roleTier: number;
  roleCode: string;
  roleName: string;
  description?: string | null;
  isSystemRole: boolean;
  isActive: boolean;
}

export interface CreateRoleDto {
  roleTier: number;
  roleCode: string;
  roleName: string;
  description?: string | null;
  isSystemRole: boolean;
}

export interface UpdateRoleDto {
  roleTier?: number;
  roleCode?: string;
  roleName?: string;
  description?: string | null;
  isSystemRole?: boolean;
  isActive?: boolean;
}

export interface RoleQueryParams extends BaseQueryParameters {
  roleTier?: number;
  isSystemRole?: boolean;
}

// ============================================================================
// Screen DTOs (DirectorDashboard-BackEnd: RbacMasterDtos.cs)
// ============================================================================

export interface ScreenDto {
  id: number;
  screenCode: string;
  screenName: string;
  module: string;
  routePath: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateScreenDto {
  screenCode: string;
  screenName: string;
  module: string;
  routePath: string;
  displayOrder: number;
}

export interface UpdateScreenDto {
  screenCode?: string;
  screenName?: string;
  module?: string;
  routePath?: string;
  displayOrder?: number;
  isActive?: boolean;
}

export interface ScreenQueryParams extends BaseQueryParameters {
  module?: string;
}

export const RESERVED_SCREEN_CODES = new Set([
  'DASHBOARD',
  'USER_MANAGEMENT',
  'SYSTEM_CONFIG',
  'SECURITY_RBAC',
]);

// ============================================================================
// Role-Screen Permission DTOs (RoleScreenPermissionDtos.cs)
// ============================================================================

export interface RoleScreenPermissionDto {
  id: number;
  roleId: number;
  roleCode: string;
  roleName: string;
  screenId: number;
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
  isActive: boolean;
}

export interface RolePermissionMatrixDto {
  roleId: number;
  roleCode: string;
  roleName: string;
  roleTier: number;
  permissions: RoleScreenPermissionDto[];
}

export interface ScreenPermissionItemDto {
  screenId: number;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}

export interface UpdateRoleScreenPermissionsDto {
  permissions: ScreenPermissionItemDto[];
}

export interface UpdateSingleScreenPermissionDto {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canExport: boolean;
}

// ============================================================================
// Zod Schemas (Derived from Backend DTOs + SQL Constraints)
// ============================================================================

export const roleDtoSchema = z.object({
  id: z.number().int().positive(),
  roleTier: z.number().int().min(0),
  roleCode: z.string().min(1),
  roleName: z.string().min(1),
  description: z.string().nullable().optional(),
  isSystemRole: z.boolean(),
  isActive: z.boolean(),
});

export const screenDtoSchema = z.object({
  id: z.number().int().positive(),
  screenCode: z.string().min(1),
  screenName: z.string().min(1),
  module: z.string().min(1),
  routePath: z.string().min(1),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

export const roleScreenPermissionDtoSchema = z.object({
  id: z.number().int().min(0),
  roleId: z.number().int().positive(),
  roleCode: z.string().min(1),
  roleName: z.string().min(1),
  screenId: z.number().int().positive(),
  screenCode: z.string().min(1),
  screenName: z.string().min(1),
  module: z.string(),
  routePath: z.string(),
  displayOrder: z.number().int(),
  canView: z.boolean(),
  canCreate: z.boolean(),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
  canExport: z.boolean(),
  isActive: z.boolean(),
});

export const rolePermissionMatrixDtoSchema = z.object({
  roleId: z.number().int().positive(),
  roleCode: z.string().min(1),
  roleName: z.string().min(1),
  roleTier: z.number().int().min(0),
  permissions: z.array(roleScreenPermissionDtoSchema),
});

export function createRoleFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  descriptionMax: string;
  tierInvalid: string;
}) {
  return z.object({
    roleTier: z.coerce.number().int(messages.tierInvalid).min(0, messages.tierInvalid).max(10, messages.tierInvalid),
    roleCode: z.string().trim().min(1, messages.codeRequired).max(50, messages.codeMax),
    roleName: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    description: z.string().trim().max(300, messages.descriptionMax).optional(),
    isSystemRole: z.boolean().default(false),
  });
}

export function createScreenFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  moduleRequired: string;
  moduleMax: string;
  routeRequired: string;
  routeMax: string;
  orderInvalid: string;
}) {
  return z.object({
    screenCode: z.string().trim().min(1, messages.codeRequired).max(50, messages.codeMax),
    screenName: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    module: z.string().trim().min(1, messages.moduleRequired).max(50, messages.moduleMax),
    routePath: z.string().trim().min(1, messages.routeRequired).max(150, messages.routeMax),
    displayOrder: z.coerce.number().int(messages.orderInvalid).min(0, messages.orderInvalid),
  });
}
