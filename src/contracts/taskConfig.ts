import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

// ============================================================================
// WorkStatus DTOs (/api/WorkStatuses)
// ============================================================================

export interface WorkStatusDto {
  id: number;
  statusCode: string;
  statusName: string;
  scopeType: string;
  category: string;
  colorHex?: string | null;
  displayOrder: number;
  isInitialState: boolean;
  isClosedState: boolean;
  description?: string | null;
  isActive: boolean;
}

export interface CreateWorkStatusDto {
  statusCode: string;
  statusName: string;
  scopeType: string;
  category: string;
  colorHex?: string | null;
  displayOrder: number;
  isInitialState: boolean;
  isClosedState: boolean;
  description?: string | null;
}

export interface UpdateWorkStatusDto {
  statusCode?: string;
  statusName?: string;
  scopeType?: string;
  category?: string;
  colorHex?: string | null;
  displayOrder?: number;
  isInitialState?: boolean;
  isClosedState?: boolean;
  description?: string | null;
  isActive?: boolean;
}

export interface WorkStatusQueryParams extends BaseQueryParameters {
  scopeType?: string;
  category?: string;
}

// ============================================================================
// WorkItemType DTOs (/api/WorkItemTypes)
// ============================================================================

export interface WorkItemTypeDto {
  id: number;
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateWorkItemTypeDto {
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
}

export interface UpdateWorkItemTypeDto {
  typeCode?: string;
  typeName?: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// WorkPriority DTOs (/api/WorkPriorities)
// ============================================================================

export interface WorkPriorityDto {
  id: number;
  priorityCode: string;
  priorityName: string;
  priorityLevel: number;
  colorHex?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateWorkPriorityDto {
  priorityCode: string;
  priorityName: string;
  priorityLevel: number;
  colorHex?: string | null;
  displayOrder: number;
}

export interface UpdateWorkPriorityDto {
  priorityCode?: string;
  priorityName?: string;
  priorityLevel?: number;
  colorHex?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// WorkSeverity DTOs (/api/WorkSeverities)
// ============================================================================

export interface WorkSeverityDto {
  id: number;
  severityCode: string;
  severityName: string;
  severityLevel: number;
  colorHex?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateWorkSeverityDto {
  severityCode: string;
  severityName: string;
  severityLevel: number;
  colorHex?: string | null;
  displayOrder: number;
}

export interface UpdateWorkSeverityDto {
  severityCode?: string;
  severityName?: string;
  severityLevel?: number;
  colorHex?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// WorkDependencyType DTOs (/api/WorkDependencyTypes)
// ============================================================================

export interface WorkDependencyTypeDto {
  id: number;
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateWorkDependencyTypeDto {
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
}

export interface UpdateWorkDependencyTypeDto {
  typeCode?: string;
  typeName?: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

// ============================================================================
// WorkHistoryChangeType DTOs (/api/WorkHistoryChangeTypes)
// ============================================================================

export interface WorkHistoryChangeTypeDto {
  id: number;
  changeTypeCode: string;
  changeTypeName: string;
  category?: string | null;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CreateWorkHistoryChangeTypeDto {
  changeTypeCode: string;
  changeTypeName: string;
  category?: string | null;
  description?: string | null;
  displayOrder: number;
}

export interface UpdateWorkHistoryChangeTypeDto {
  changeTypeCode?: string;
  changeTypeName?: string;
  category?: string | null;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface WorkHistoryChangeTypeQueryParams extends BaseQueryParameters {
  category?: string;
}

// ============================================================================
// Runtime Response Schemas
// ============================================================================

export const workStatusDtoSchema = z.object({
  id: z.number().int().positive(),
  statusCode: z.string().min(1),
  statusName: z.string().min(1),
  scopeType: z.string().min(1),
  category: z.string().min(1),
  colorHex: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isInitialState: z.boolean(),
  isClosedState: z.boolean(),
  description: z.string().nullable().optional(),
  isActive: z.boolean(),
});

export const workItemTypeDtoSchema = z.object({
  id: z.number().int().positive(),
  typeCode: z.string().min(1),
  typeName: z.string().min(1),
  description: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

export const workPriorityDtoSchema = z.object({
  id: z.number().int().positive(),
  priorityCode: z.string().min(1),
  priorityName: z.string().min(1),
  priorityLevel: z.number().int(),
  colorHex: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

export const workSeverityDtoSchema = z.object({
  id: z.number().int().positive(),
  severityCode: z.string().min(1),
  severityName: z.string().min(1),
  severityLevel: z.number().int(),
  colorHex: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

export const workDependencyTypeDtoSchema = z.object({
  id: z.number().int().positive(),
  typeCode: z.string().min(1),
  typeName: z.string().min(1),
  description: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

export const workHistoryChangeTypeDtoSchema = z.object({
  id: z.number().int().positive(),
  changeTypeCode: z.string().min(1),
  changeTypeName: z.string().min(1),
  category: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  displayOrder: z.number().int(),
  isActive: z.boolean(),
});

// ============================================================================
// Form Validation Schemas (Derived from Backend DTO DataAnnotations)
// ============================================================================

export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export function createWorkStatusFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  scopeRequired: string;
  scopeMax: string;
  categoryRequired: string;
  categoryMax: string;
  colorInvalid: string;
  displayOrderInvalid: string;
  descriptionMax: string;
}) {
  return z.object({
    statusCode: z.string().trim().min(1, messages.codeRequired).max(50, messages.codeMax),
    statusName: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    scopeType: z.string().trim().min(1, messages.scopeRequired).max(30, messages.scopeMax),
    category: z.string().trim().min(1, messages.categoryRequired).max(30, messages.categoryMax),
    colorHex: z
      .string()
      .trim()
      .max(10, messages.colorInvalid)
      .refine((v) => !v || HEX_COLOR_REGEX.test(v), messages.colorInvalid)
      .optional(),
    displayOrder: z.coerce.number().int(messages.displayOrderInvalid).min(0, messages.displayOrderInvalid),
    isInitialState: z.boolean().default(false),
    isClosedState: z.boolean().default(false),
    description: z.string().trim().max(300, messages.descriptionMax).optional(),
  });
}

export function createCodeNameDescOrderSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  descriptionMax: string;
  displayOrderInvalid: string;
}) {
  return z.object({
    typeCode: z.string().trim().min(1, messages.codeRequired).max(30, messages.codeMax),
    typeName: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    description: z.string().trim().max(300, messages.descriptionMax).optional(),
    displayOrder: z.coerce.number().int(messages.displayOrderInvalid).min(0, messages.displayOrderInvalid),
  });
}

export function createLevelCatalogFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  levelInvalid: string;
  colorInvalid: string;
  displayOrderInvalid: string;
}) {
  return z.object({
    code: z.string().trim().min(1, messages.codeRequired).max(30, messages.codeMax),
    name: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    level: z.coerce.number().int(messages.levelInvalid).min(0, messages.levelInvalid),
    colorHex: z
      .string()
      .trim()
      .max(10, messages.colorInvalid)
      .refine((v) => !v || HEX_COLOR_REGEX.test(v), messages.colorInvalid)
      .optional(),
    displayOrder: z.coerce.number().int(messages.displayOrderInvalid).min(0, messages.displayOrderInvalid),
  });
}

export function createWorkHistoryChangeTypeFormSchema(messages: {
  codeRequired: string;
  codeMax: string;
  nameRequired: string;
  nameMax: string;
  categoryMax: string;
  descriptionMax: string;
  displayOrderInvalid: string;
}) {
  return z.object({
    changeTypeCode: z.string().trim().min(1, messages.codeRequired).max(40, messages.codeMax),
    changeTypeName: z.string().trim().min(1, messages.nameRequired).max(100, messages.nameMax),
    category: z.string().trim().max(50, messages.categoryMax).optional(),
    description: z.string().trim().max(300, messages.descriptionMax).optional(),
    displayOrder: z.coerce.number().int(messages.displayOrderInvalid).min(0, messages.displayOrderInvalid),
  });
}
