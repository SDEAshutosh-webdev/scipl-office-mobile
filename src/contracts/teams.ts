import { z } from 'zod';
import type { BaseQueryParameters } from '@/core/api/backendEnvelope';

export const teamMemberDtoSchema = z.object({
  id: z.number(),
  membershipId: z.number().optional(),
  teamId: z.number(),
  userId: z.number(),
  fullName: z.string(),
  employeeCode: z.string(),
  email: z.string().nullable().optional(),
  phoneNumber: z.string(),
  primaryCorporateRole: z.string(),
  memberRoleId: z.number(),
  roleCode: z.string(),
  squadRole: z.string().optional(),
  roleName: z.string(),
  activeTasksCount: z.number(),
  joinedDate: z.string(),
  joinedAt: z.string().optional(),
  isActive: z.boolean(),
});

export type TeamMemberDto = z.infer<typeof teamMemberDtoSchema>;

export interface AssignTeamMemberDto {
  userId: number;
  memberRoleId?: number;
  squadRole?: string;
}

export interface UpdateMemberRoleDto {
  memberRoleId?: number;
  squadRole?: string;
}

export const assignableUserDtoSchema = z.object({
  userId: z.number(),
  employeeCode: z.string(),
  fullName: z.string(),
  email: z.string().nullable().optional(),
  phoneNumber: z.string(),
  primaryRole: z.string(),
  divisionId: z.number(),
  divisionName: z.string(),
  currentSquadCount: z.number(),
});

export type AssignableUserDto = z.infer<typeof assignableUserDtoSchema>;

export interface AssignableUserQueryParams {
  search?: string;
  divisionId?: number;
  page?: number;
  pageSize?: number;
}

export const teamDtoSchema = z.object({
  id: z.number(),
  teamCode: z.string(),
  code: z.string().optional(),
  teamName: z.string(),
  name: z.string().optional(),
  divisionId: z.number(),
  divisionName: z.string(),
  municipalCorporationId: z.number().nullable().optional(),
  departmentId: z.number().nullable().optional(),
  managerUserId: z.number().nullable().optional(),
  managerName: z.string().nullable().optional(),
  leadUserId: z.number(),
  leadName: z.string(),
  leadUserName: z.string().optional(),
  description: z.string().nullable().optional(),
  memberCount: z.number(),
  activeWorkItemsCount: z.number(),
  completedWorkItemsCount: z.number(),
  status: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().nullable().optional(),
  members: z.array(teamMemberDtoSchema).default([]),
});

export type TeamDto = z.infer<typeof teamDtoSchema>;

export interface CreateTeamDto {
  teamCode: string;
  teamName: string;
  divisionId: number;
  municipalCorporationId?: number | null;
  departmentId?: number | null;
  managerUserId?: number | null;
  leadUserId: number;
  description?: string | null;
}

export interface UpdateTeamDto {
  teamName?: string;
  managerUserId?: number | null;
  leadUserId?: number;
  description?: string | null;
  status?: string;
}

export interface TeamQueryParams extends BaseQueryParameters {
  divisionId?: number;
  status?: string;
  leadUserId?: number;
  userId?: number;
}

export interface TeamFormValidationMessages {
  codeRequired: string;
  codeInvalid: string;
  nameRequired: string;
  nameMax: string;
  divisionRequired: string;
  leadRequired: string;
  descriptionMax: string;
}

export function createTeamFormSchema(messages: TeamFormValidationMessages) {
  return z.object({
    teamCode: z
      .string()
      .trim()
      .min(1, messages.codeRequired)
      .regex(/^[A-Za-z0-9_-]{2,30}$/, messages.codeInvalid),
    teamName: z
      .string()
      .trim()
      .min(1, messages.nameRequired)
      .max(120, messages.nameMax),
    divisionId: z.number().int().positive(messages.divisionRequired),
    municipalCorporationId: z.number().int().positive().nullable().optional(),
    departmentId: z.number().int().positive().nullable().optional(),
    managerUserId: z.number().int().positive().nullable().optional(),
    leadUserId: z.number().int().positive(messages.leadRequired),
    description: z
      .string()
      .trim()
      .max(500, messages.descriptionMax)
      .optional()
      .or(z.literal('')),
    status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
  });
}
