import { UnifiedUserProfile } from '@/contracts/unifiedProfile';
import {
  OrganisationalMemberships,
  ScopedRoleAssignment,
} from '@/core/auth/authorization';

export function detectProfileRevocations(
  prevCapabilities: string[],
  prevRoles: ScopedRoleAssignment[],
  prevMemberships: OrganisationalMemberships | null,
  validated: UnifiedUserProfile
): { nextCapabilities: string[]; nextCapSet: Set<string>; hadRevocation: boolean } {
  const nextCapabilities = Array.isArray(validated.effectiveCapabilities)
    ? [...validated.effectiveCapabilities]
    : [];
  const nextCapSet = new Set(nextCapabilities);
  const capabilityRevoked = prevCapabilities.some((cap) => !nextCapSet.has(cap));

  const roleRevoked = prevRoles.some((prevRole) => {
    const matchingNext = validated.roleAssignments.find(
      (nextRole) =>
        nextRole.roleCode === prevRole.roleCode &&
        nextRole.scopeType === prevRole.scopeType &&
        nextRole.scopeId === prevRole.scopeId
    );
    if (!matchingNext) {
      return true;
    }
    const nextRoleCaps = new Set(matchingNext.capabilities);
    return prevRole.capabilities.some((cap) => !nextRoleCaps.has(cap));
  });

  const nextMemberships = validated.memberships;
  const membershipRevoked = Boolean(
    prevMemberships &&
      (!nextMemberships ||
        prevMemberships.organisationId !== nextMemberships.organisationId ||
        prevMemberships.divisionIds.some((id) => !nextMemberships.divisionIds.includes(id)) ||
        prevMemberships.teamIds.some((id) => !nextMemberships.teamIds.includes(id)) ||
        prevMemberships.projectIds.some((id) => !nextMemberships.projectIds.includes(id)))
  );

  return {
    nextCapabilities,
    nextCapSet,
    hadRevocation: capabilityRevoked || roleRevoked || membershipRevoked,
  };
}
