import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

// ============================================================================
// Division DTOs (DirectorDashboard-BackEnd: OrganizationMasterDtos.cs + SQL)
// ============================================================================

export interface DivisionDto {
  id: number;
  name: string;
  code: string;
  headquartersCity: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateDivisionDto {
  name: string;
  code: string;
  headquartersCity: string;
  displayOrder: number;
}

export interface UpdateDivisionDto {
  name?: string;
  code?: string;
  headquartersCity?: string;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// Department DTOs
// ============================================================================

export interface DepartmentDto {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  standardStaffRatio: number;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateDepartmentDto {
  code: string;
  name: string;
  description?: string | null;
  standardStaffRatio: number;
  displayOrder: number;
}

export interface UpdateDepartmentDto {
  code?: string;
  name?: string;
  description?: string | null;
  standardStaffRatio?: number;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// Municipal Corporation DTOs
// ============================================================================

export interface MunicipalCorporationDto {
  id: number;
  divisionId: number;
  divisionName: string;
  corporationName: string;
  shortCode: string;
  district: string;
  headOfficeAddress?: string | null;
  gstNumber?: string | null;
  panNumber?: string | null;
  isActive: boolean;
}

export interface CreateMunicipalCorporationDto {
  divisionId: number;
  corporationName: string;
  shortCode: string;
  district: string;
  headOfficeAddress?: string | null;
  gstNumber?: string | null;
  panNumber?: string | null;
}

export interface UpdateMunicipalCorporationDto {
  divisionId?: number;
  corporationName?: string;
  shortCode?: string;
  district?: string;
  headOfficeAddress?: string | null;
  gstNumber?: string | null;
  panNumber?: string | null;
  isActive?: boolean;
}

export interface MunicipalCorporationQueryParams extends BaseQueryParameters {
  divisionId?: number;
}

export type MasterActiveFilter = 'active' | 'inactive' | 'all';

export function activeFilterToQueryParam(filter: MasterActiveFilter): boolean | null {
  if (filter === 'active') return true;
  if (filter === 'inactive') return false;
  return null;
}

// ============================================================================
// Zod Schemas (Derived from Backend DTOs + SQL Server Column Constraints)
// ============================================================================

export function createDivisionFormSchema(messages: {
  nameRequired: string;
  nameMax: string;
  codeRequired: string;
  codeMax: string;
  cityRequired: string;
  cityMax: string;
  orderInvalid: string;
}) {
  return z.object({
    name: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    code: z.string().trim().min(1, messages.codeRequired).max(10, messages.codeMax),
    headquartersCity: z.string().trim().min(1, messages.cityRequired).max(100, messages.cityMax),
    displayOrder: z.coerce
      .number()
      .int(messages.orderInvalid)
      .min(0, messages.orderInvalid),
  });
}

export function createDepartmentFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  descriptionMax: string;
  ratioInvalid: string;
  orderInvalid: string;
}) {
  return z.object({
    code: z.string().trim().min(1, messages.codeRequired).max(30, messages.codeMax),
    name: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    description: z.string().trim().max(300, messages.descriptionMax).optional(),
    standardStaffRatio: z.coerce
      .number()
      .min(0, messages.ratioInvalid)
      .max(999.99, messages.ratioInvalid),
    displayOrder: z.coerce
      .number()
      .int(messages.orderInvalid)
      .min(0, messages.orderInvalid),
  });
}

export function createMunicipalCorporationFormSchema(messages: {
  divisionRequired: string;
  nameRequired: string;
  nameMax: string;
  shortCodeRequired: string;
  shortCodeMax: string;
  districtRequired: string;
  districtMax: string;
  addressMax: string;
  gstMax: string;
  panMax: string;
}) {
  return z.object({
    divisionId: z.coerce.number().int().positive(messages.divisionRequired),
    corporationName: z.string().trim().min(1, messages.nameRequired).max(150, messages.nameMax),
    shortCode: z.string().trim().min(1, messages.shortCodeRequired).max(20, messages.shortCodeMax),
    district: z.string().trim().min(1, messages.districtRequired).max(100, messages.districtMax),
    headOfficeAddress: z.string().trim().max(300, messages.addressMax).optional(),
    gstNumber: z.string().trim().max(20, messages.gstMax).optional(),
    panNumber: z.string().trim().max(15, messages.panMax).optional(),
  });
}

/**
 * Lightweight Zod resolver for React Hook Form without introducing extra resolver packages.
 */
export function zodFormResolver<TFieldValues extends Record<string, unknown>>(
  schema: z.ZodTypeAny
) {
  return async (values: TFieldValues) => {
    const result = schema.safeParse(values);
    if (result.success) {
      return { values: result.data as TFieldValues, errors: {} };
    }
    const fieldErrors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const path = issue.path[0];
      if (typeof path === 'string' && !fieldErrors[path]) {
        fieldErrors[path] = { type: issue.code, message: issue.message };
      }
    }
    return { values: {}, errors: fieldErrors };
  };
}
