export type ScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';

export interface ScopedRoleAssignment {
  roleId: string;
  roleCode: string; // Configurable custom roles supported (no fixed union restriction)
  roleName?: string;
  scopeType: ScopeType;
  scopeId: string;
  capabilities: string[];
}

export interface OrganisationalMemberships {
  organisationId: string;
  divisionIds: string[];
  teamIds: string[];
  projectIds: string[];
}

export interface ResourceAccessContext {
  organisationId?: string | null;
  activeOrganisationId?: string | null;
  scopeType?: ScopeType;
  scopeId?: string | null;
}

/**
 * Feature visibility check: determines whether a UI feature/entry point
 * should be shown because the user holds `capability` in at least one scope
 * within an active organisation.
 * Denies visibility when `organisationId` is missing.
 */
export function hasAnyCapability(
  assignments: readonly ScopedRoleAssignment[],
  capability: string,
  organisationId?: string | null
): boolean {
  if (!organisationId || !assignments || assignments.length === 0) {
    return false;
  }
  return assignments.some((assignment) => assignment.capabilities.includes(capability));
}

/**
 * Resource authorisation check: determines whether the authenticated employee
 * is authorised to perform `capability` on a specific resource/scope.
 * - Denies when `organisationId` is missing.
 * - Denies when a non-organisation `scopeType` is specified without `scopeId`.
 * - Never flattens scoped permissions into unrestricted global permissions.
 */
export function canAccessResource(
  assignments: readonly ScopedRoleAssignment[],
  capability: string,
  context: ResourceAccessContext
): boolean {
  if (!context.organisationId || !assignments || assignments.length === 0) {
    return false;
  }
  if (context.activeOrganisationId && context.organisationId !== context.activeOrganisationId) {
    return false;
  }

  const { scopeType, scopeId } = context;

  // Protected non-organisation actions require explicit scopeId
  if (scopeType && scopeType !== 'organisation' && !scopeId) {
    return false;
  }

  return assignments.some((assignment) => {
    if (!assignment.capabilities.includes(capability)) {
      return false;
    }
    if (assignment.scopeType === 'organisation') {
      return true;
    }
    if (!scopeType || scopeType === 'organisation') {
      return false;
    }
    return assignment.scopeType === scopeType && assignment.scopeId === scopeId;
  });
}

/**
 * Backward-compatible scoped capability helper.
 * Delegates to `canAccessResource` when scope is provided, or `hasAnyCapability` for visibility.
 */
export function hasScopedCapability(
  assignments: readonly ScopedRoleAssignment[],
  capability: string,
  scopeType?: ScopeType,
  scopeId?: string,
  organisationId: string | null = 'org-default'
): boolean {
  if (!scopeType) {
    return hasAnyCapability(assignments, capability, organisationId);
  }
  return canAccessResource(assignments, capability, {
    organisationId,
    scopeType,
    scopeId: scopeId ?? null,
  });
}
