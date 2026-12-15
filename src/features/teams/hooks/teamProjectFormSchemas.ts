import {
  createProjectFormSchema,
  SUPPORTED_PROJECT_METHODOLOGY,
  type WorkProjectDto,
} from '@/contracts/projects';
import { createTeamFormSchema, type TeamDto } from '@/contracts/teams';

import type { TranslationKey } from '@/i18n';

type TranslateFn = (key: TranslationKey) => string;

export function buildTeamSchema(t: TranslateFn) {
  return createTeamFormSchema({
    codeRequired: t('workspace.teams.validation.codeRequired'),
    codeInvalid: t('workspace.teams.validation.codeInvalid'),
    nameRequired: t('workspace.teams.validation.nameRequired'),
    nameMax: t('workspace.teams.validation.nameMax'),
    divisionRequired: t('workspace.teams.validation.divisionRequired'),
    leadRequired: t('workspace.teams.validation.leadRequired'),
    descriptionMax: t('workspace.teams.validation.descriptionMax'),
  });
}

export function getTeamFormDefaults(initialTeam?: TeamDto | null) {
  if (!initialTeam) {
    return {
      teamCode: '',
      teamName: '',
      divisionId: 0,
      municipalCorporationId: null,
      departmentId: null,
      managerUserId: null,
      leadUserId: 0,
      description: '',
      status: 'ACTIVE' as const,
    };
  }
  return {
    teamCode: initialTeam.teamCode,
    teamName: initialTeam.teamName,
    divisionId: initialTeam.divisionId,
    municipalCorporationId: initialTeam.municipalCorporationId ?? null,
    departmentId: initialTeam.departmentId ?? null,
    managerUserId: initialTeam.managerUserId ?? null,
    leadUserId: initialTeam.leadUserId,
    description: initialTeam.description ?? '',
    status: (initialTeam.status?.toUpperCase() === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE') as
      | 'ACTIVE'
      | 'ARCHIVED',
  };
}

export function buildProjectSchema(t: TranslateFn) {
  return createProjectFormSchema({
    keyRequired: t('workspace.projects.validation.keyRequired'),
    keyInvalid: t('workspace.projects.validation.keyInvalid'),
    nameRequired: t('workspace.projects.validation.nameRequired'),
    nameMax: t('workspace.projects.validation.nameMax'),
    divisionRequired: t('workspace.projects.validation.divisionRequired'),
    descriptionMax: t('workspace.projects.validation.descriptionMax'),
    dateFormatInvalid: t('workspace.projects.validation.dateFormatInvalid'),
    targetBeforeStart: t('workspace.projects.validation.targetBeforeStart'),
  });
}

const toIsoDateInput = (value?: string | null): string => (value ? value.slice(0, 10) : '');

export function getProjectFormDefaults(initialProject?: WorkProjectDto | null) {
  if (!initialProject) {
    return {
      projectKey: '',
      projectName: '',
      description: '',
      divisionId: 0,
      municipalCorporationId: null,
      departmentId: null,
      projectManagerUserId: null,
      leadCoordinatorUserId: null,
      methodology: SUPPORTED_PROJECT_METHODOLOGY,
      startDate: '',
      targetEndDate: '',
      actualEndDate: '',
      statusId: null,
    };
  }
  return {
    projectKey: initialProject.projectKey,
    projectName: initialProject.projectName,
    description: initialProject.description ?? '',
    divisionId: initialProject.divisionId,
    municipalCorporationId: initialProject.municipalCorporationId ?? null,
    departmentId: initialProject.departmentId ?? null,
    projectManagerUserId: initialProject.projectManagerUserId ?? null,
    leadCoordinatorUserId: initialProject.leadCoordinatorUserId ?? null,
    methodology: SUPPORTED_PROJECT_METHODOLOGY,
    startDate: toIsoDateInput(initialProject.startDate),
    targetEndDate: toIsoDateInput(initialProject.targetEndDate),
    actualEndDate: toIsoDateInput(initialProject.actualEndDate),
    statusId: initialProject.statusId,
  };
}
