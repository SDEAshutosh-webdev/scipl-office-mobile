import { isAuthorizedMasterAdmin, isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { AppError } from '@/core/errors/AppError';
import { sessionService, useSessionStore } from '@/engines/session/session.service';

export function captureExecutionAuthSnapshot() {
  const s = useSessionStore.getState();
  return {
    sessionGeneration: sessionService.getSessionGeneration(),
    accountId: s.accountId,
    organisationId: s.organisationId,
    permissionGeneration: s.permissionGeneration,
  };
}

function assertActiveSessionContext(expected?: {
  sessionGeneration: number;
  accountId: string;
}) {
  const s = useSessionStore.getState();
  if (!s.isAuthenticated || s.sessionSource !== 'real' || !s.organisationId) {
    throw new AppError({
      title: 'Unauthorized',
      status: 401,
      kind: 'auth',
      detail: 'An active authenticated session is required for this operation.',
    });
  }
  if (
    expected &&
    (sessionService.getSessionGeneration() !== expected.sessionGeneration ||
      s.accountId !== expected.accountId)
  ) {
    throw new AppError({
      title: 'Session Changed',
      status: 401,
      kind: 'auth',
      detail: 'Session changed while preparing this operation. Please retry.',
    });
  }
  return s;
}

export function assertSuperAdminExecution(expected?: {
  sessionGeneration: number;
  accountId: string;
}): void {
  const s = assertActiveSessionContext(expected);
  if (
    !isAuthorizedSuperAdmin({
      isAuthenticated: s.isAuthenticated,
      sessionSource: s.sessionSource,
      roleAssignments: s.roleAssignments,
    })
  ) {
    throw new AppError({
      title: 'Forbidden',
      status: 403,
      kind: 'forbidden',
      detail: 'Only SUPER_ADMIN is authorized to modify roles, screens, or permissions.',
    });
  }
}

export function assertMasterAdminExecution(expected?: {
  sessionGeneration: number;
  accountId: string;
}): void {
  const s = assertActiveSessionContext(expected);
  if (
    !isAuthorizedMasterAdmin({
      isAuthenticated: s.isAuthenticated,
      sessionSource: s.sessionSource,
      roleAssignments: s.roleAssignments,
    })
  ) {
    throw new AppError({
      title: 'Forbidden',
      status: 403,
      kind: 'forbidden',
      detail: 'Only ADMIN or SUPER_ADMIN is authorized to modify master records.',
    });
  }
}

export type WorkspaceMutationAction = 'create' | 'edit' | 'delete';

function hasCapabilitySet(
  canSee: (cap: string) => boolean,
  domain: 'teams' | 'projects',
  action: WorkspaceMutationAction
): boolean {
  if (canSee(`${domain}.manage`)) return true;
  return canSee(`${domain}.${action}`);
}

export function assertTeamActionExecution(
  action: WorkspaceMutationAction,
  expected?: { sessionGeneration: number; accountId: string }
): void {
  const s = assertActiveSessionContext(expected);
  const isAdmin = isAuthorizedMasterAdmin({
    isAuthenticated: s.isAuthenticated,
    sessionSource: s.sessionSource,
    roleAssignments: s.roleAssignments,
  });
  if (!isAdmin && !hasCapabilitySet(s.canSee, 'teams', action)) {
    throw new AppError({
      title: 'Forbidden',
      status: 403,
      kind: 'forbidden',
      detail: 'You do not have permission to modify teams or team members.',
    });
  }
}

export function assertProjectActionExecution(
  action: WorkspaceMutationAction,
  expected?: { sessionGeneration: number; accountId: string }
): void {
  const s = assertActiveSessionContext(expected);
  const isAdmin = isAuthorizedMasterAdmin({
    isAuthenticated: s.isAuthenticated,
    sessionSource: s.sessionSource,
    roleAssignments: s.roleAssignments,
  });
  if (!isAdmin && !hasCapabilitySet(s.canSee, 'projects', action)) {
    throw new AppError({
      title: 'Forbidden',
      status: 403,
      kind: 'forbidden',
      detail: 'You do not have permission to modify projects.',
    });
  }
}
