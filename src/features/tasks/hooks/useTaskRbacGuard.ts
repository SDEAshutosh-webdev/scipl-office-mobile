import { useCallback, useContext, useMemo } from 'react';
import { QueryClient, QueryClientContext, useQueries, useQuery } from '@tanstack/react-query';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import type { EffectiveTaskPermissionsDto } from '@/contracts/teamRbac';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { teamRbacKeys } from '@/features/masters/hooks/teamRbacKeys';
import { teamRbacRepository } from '@/features/masters/repositories/teamRbac.repository';

export type TaskSubScreenCode = 'BACKLOG' | 'BOARD' | 'QA_GATE' | 'PROJECTS';

export interface TaskActionCapabilities {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canAssign: boolean;
  canVerify: boolean;
  canClose: boolean;
}

const fallbackQueryClient = new QueryClient();

export function useEffectiveTaskPermissionsQuery(teamId?: number, enabled: boolean = true) {
  const ctxClient = useContext(QueryClientContext);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const accountId = useSessionStore((s) => s.accountId);
  const organisationId = useSessionStore((s) => s.organisationId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  return useQuery<EffectiveTaskPermissionsDto>(
    {
      queryKey: teamRbacKeys.taskRbacEffective(organisationId, accountId, permissionGeneration, teamId),
      queryFn: () => teamRbacRepository.getEffectivePermissions(teamId !== undefined ? { teamId } : undefined),
      enabled: Boolean(enabled && isAuthenticated && organisationId),
      staleTime: 60_000,
    },
    ctxClient ?? fallbackQueryClient
  );
}

export function resolveTaskActionCapabilities(params: {
  isAuthenticated: boolean;
  sessionSource: 'real' | null;
  isMasterAdmin: boolean;
  hasSystemScreenView: boolean;
  /** Server-issued TASKS_PROJECTS.canCreate: allows creation without a squad role. */
  hasSystemCreate?: boolean;
  teamId?: number;
  effective?: EffectiveTaskPermissionsDto | null;
  subScreenCode: TaskSubScreenCode;
}): TaskActionCapabilities {
  if (!params.isAuthenticated || params.sessionSource !== 'real' || !params.hasSystemScreenView) {
    return {
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canAssign: false,
      canVerify: false,
      canClose: false,
    };
  }

  const isGlobalManager = Boolean(
    params.isMasterAdmin || params.effective?.isGlobalAdminOrManager
  );
  // Team-less tasks must not inherit aggregate permissions from unrelated teams
  const hasVerifiedTeamScope = typeof params.teamId === 'number' && params.teamId > 0;
  const subScreens = hasVerifiedTeamScope ? params.effective?.subScreens ?? {} : {};
  const sub = subScreens[params.subScreenCode];

  return {
    canView: true,
    canCreate: isGlobalManager || Boolean(params.hasSystemCreate) || Boolean(sub?.canCreate),
    canEdit: isGlobalManager || Boolean(sub?.canEdit),
    canDelete: isGlobalManager || Boolean(sub?.canDelete),
    canAssign: isGlobalManager || Boolean(sub?.canAssign),
    canVerify: isGlobalManager || Boolean(sub?.canVerify),
    canClose: isGlobalManager || Boolean(sub?.canClose),
  };
}

export function useTaskRbacGuard(subScreenCode: TaskSubScreenCode = 'BACKLOG', teamId?: number) {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const accountId = useSessionStore((s) => s.accountId);
  const organisationId = useSessionStore((s) => s.organisationId);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const profile = useSessionStore((s) => s.profile);
  const canSee = useSessionStore((s) => s.canSee);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  const { data: effective } = useEffectiveTaskPermissionsQuery(teamId, isAuthenticated);

  const isMasterAdmin = isAuthorizedMasterAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
  });

  const hasSystemScreenView =
    canSee('tasks.read') ||
    canSee('tasks.view') ||
    Boolean(
      profile?.screenPermissions?.some(
        (p) => p.screenCode?.toUpperCase() === 'TASKS_PROJECTS' && p.canView
      )
    );

  const capabilities = resolveTaskActionCapabilities({
    isAuthenticated,
    sessionSource,
    isMasterAdmin,
    hasSystemScreenView,
    hasSystemCreate: canSee('tasks.create'),
    teamId,
    effective,
    subScreenCode,
  });

  const capturedGen = sessionService.getSessionGeneration();

  const assertActionAllowed = useCallback(
    (action: keyof TaskActionCapabilities) => {
      const live = useSessionStore.getState();
      if (
        !live.isAuthenticated ||
        live.accountId !== accountId ||
        live.organisationId !== organisationId ||
        live.permissionGeneration !== permissionGeneration ||
        sessionService.getSessionGeneration() !== capturedGen
      ) {
        throw new Error('Session or permissions changed. Please retry.');
      }
      if (!capabilities[action]) {
        throw new Error('You do not have permission to perform this action.');
      }
    },
    [accountId, capabilities, capturedGen, organisationId, permissionGeneration]
  );

  return { capabilities, effective, assertActionAllowed };
}

/**
 * Whether the user may create a task in at least one place: system-wide, or in any squad
 * they belong to. Controls entry points only; the chosen team is re-checked on submit.
 */
export function useCanCreateTask(): boolean {
  const { capabilities, effective } = useTaskRbacGuard('BACKLOG');
  return (
    capabilities.canCreate ||
    (capabilities.canView && Boolean(effective?.subScreens?.BACKLOG?.canCreate))
  );
}

export function useEffectiveTaskPermissionsMap(
  teamIds: readonly (number | string | null | undefined)[],
  enabled: boolean = true
): Record<number, EffectiveTaskPermissionsDto | undefined> {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const accountId = useSessionStore((s) => s.accountId);
  const organisationId = useSessionStore((s) => s.organisationId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  const uniqueTeamIds = useMemo(() => {
    const set = new Set<number>();
    for (const raw of teamIds) {
      const n = Number(raw);
      if (Number.isInteger(n) && n > 0) set.add(n);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [teamIds]);

  const ctxClient = useContext(QueryClientContext);
  const results = useQueries(
    {
      queries: uniqueTeamIds.map((id) => ({
        queryKey: teamRbacKeys.taskRbacEffective(organisationId, accountId, permissionGeneration, id),
        queryFn: () => teamRbacRepository.getEffectivePermissions({ teamId: id }),
        enabled: Boolean(enabled && isAuthenticated && organisationId),
        staleTime: 60_000,
      })),
    },
    ctxClient ?? fallbackQueryClient
  );

  return useMemo(() => {
    const map: Record<number, EffectiveTaskPermissionsDto | undefined> = {};
    uniqueTeamIds.forEach((id, idx) => {
      map[id] = results[idx]?.data;
    });
    return map;
  }, [results, uniqueTeamIds]);
}

export function useTaskPermissionContext() {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const accountId = useSessionStore((s) => s.accountId);
  const organisationId = useSessionStore((s) => s.organisationId);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const profile = useSessionStore((s) => s.profile);
  const canSee = useSessionStore((s) => s.canSee);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);

  const isMasterAdmin = isAuthorizedMasterAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
  });

  const hasSystemScreenView =
    canSee('tasks.read') ||
    canSee('tasks.view') ||
    Boolean(
      profile?.screenPermissions?.some(
        (p) => p.screenCode?.toUpperCase() === 'TASKS_PROJECTS' && p.canView
      )
    );

  const capturedGen = sessionService.getSessionGeneration();

  const assertSessionStable = useCallback(() => {
    const live = useSessionStore.getState();
    if (
      !live.isAuthenticated ||
      live.accountId !== accountId ||
      live.organisationId !== organisationId ||
      live.permissionGeneration !== permissionGeneration ||
      sessionService.getSessionGeneration() !== capturedGen
    ) {
      throw new Error('Session or permissions changed. Please retry.');
    }
  }, [accountId, capturedGen, organisationId, permissionGeneration]);

  return {
    isAuthenticated,
    accountId,
    sessionSource,
    isMasterAdmin,
    hasSystemScreenView,
    assertSessionStable,
  };
}
