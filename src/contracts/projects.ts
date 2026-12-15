import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

export const SUPPORTED_PROJECT_METHODOLOGY = 'TASK_MANAGEMENT' as const;

export const workProjectDtoSchema = z.object({
  id: z.number(),
  projectKey: z.string(),
  projectName: z.string(),
  description: z.string().nullable().optional(),
  divisionId: z.number(),
  divisionName: z.string(),
  municipalCorporationId: z.number().nullable().optional(),
  municipalCorporationName: z.string().nullable().optional(),
  departmentId: z.number().nullable().optional(),
  departmentName: z.string().nullable().optional(),
  projectManagerUserId: z.number().nullable().optional(),
  projectManagerName: z.string().nullable().optional(),
  leadCoordinatorUserId: z.number().nullable().optional(),
  leadCoordinatorName: z.string().nullable().optional(),
  methodology: z.string(),
  startDate: z.string().nullable().optional(),
  targetEndDate: z.string().nullable().optional(),
  actualEndDate: z.string().nullable().optional(),
  statusId: z.number(),
  statusCode: z.string(),
  statusName: z.string(),
  statusColorHex: z.string(),
  workItemCount: z.number(),
  activeWorkItemsCount: z.number(),
  completedWorkItemsCount: z.number(),
  progressPercentage: z.number(),
});

export type WorkProjectDto = z.infer<typeof workProjectDtoSchema>;

export interface CreateWorkProjectDto {
  projectKey: string;
  projectName: string;
  description?: string | null;
  divisionId: number;
  municipalCorporationId?: number | null;
  departmentId?: number | null;
  projectManagerUserId?: number | null;
  leadCoordinatorUserId?: number | null;
  methodology?: string;
  startDate?: string | null;
  targetEndDate?: string | null;
  statusId?: number | null;
}

export interface UpdateWorkProjectDto {
  projectName?: string;
  description?: string | null;
  divisionId?: number;
  municipalCorporationId?: number | null;
  departmentId?: number | null;
  projectManagerUserId?: number | null;
  leadCoordinatorUserId?: number | null;
  methodology?: string;
  startDate?: string | null;
  targetEndDate?: string | null;
  actualEndDate?: string | null;
  statusId?: number | null;
}

export interface WorkProjectQueryParams extends BaseQueryParameters {
  divisionId?: number;
  municipalCorporationId?: number;
  departmentId?: number;
  projectManagerUserId?: number;
  statusId?: number;
  statusCode?: string;
}

export interface ProjectFormValidationMessages {
  keyRequired: string;
  keyInvalid: string;
  nameRequired: string;
  nameMax: string;
  divisionRequired: string;
  descriptionMax: string;
  dateFormatInvalid: string;
  targetBeforeStart: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function createProjectFormSchema(messages: ProjectFormValidationMessages) {
  return z
    .object({
      projectKey: z
        .string()
        .trim()
        .min(1, messages.keyRequired)
        .transform((v) => v.toUpperCase())
        .refine((v) => /^[A-Z0-9-]{2,20}$/.test(v), messages.keyInvalid),
      projectName: z
        .string()
        .trim()
        .min(1, messages.nameRequired)
        .max(150, messages.nameMax),
      description: z
        .string()
        .trim()
        .max(500, messages.descriptionMax)
        .optional()
        .or(z.literal('')),
      divisionId: z.number().int().positive(messages.divisionRequired),
      municipalCorporationId: z.number().int().positive().nullable().optional(),
      departmentId: z.number().int().positive().nullable().optional(),
      projectManagerUserId: z.number().int().positive().nullable().optional(),
      leadCoordinatorUserId: z.number().int().positive().nullable().optional(),
      methodology: z.literal(SUPPORTED_PROJECT_METHODOLOGY),
      startDate: z
        .string()
        .trim()
        .refine((v) => !v || ISO_DATE_RE.test(v), messages.dateFormatInvalid)
        .optional()
        .or(z.literal('')),
      targetEndDate: z
        .string()
        .trim()
        .refine((v) => !v || ISO_DATE_RE.test(v), messages.dateFormatInvalid)
        .optional()
        .or(z.literal('')),
      actualEndDate: z
        .string()
        .trim()
        .refine((v) => !v || ISO_DATE_RE.test(v), messages.dateFormatInvalid)
        .optional()
        .or(z.literal('')),
      statusId: z.number().int().positive().nullable().optional(),
    })
    .refine(
      (data) => {
        if (data.startDate && data.targetEndDate) {
          return data.targetEndDate >= data.startDate;
        }
        return true;
      },
      {
        message: messages.targetBeforeStart,
        path: ['targetEndDate'],
      }
    );
}
