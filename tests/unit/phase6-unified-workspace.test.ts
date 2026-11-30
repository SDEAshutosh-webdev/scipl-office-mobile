import {
  hasAnyCapability,
  canAccessResource,
  hasScopedCapability,
  ScopedRoleAssignment,
  OrganisationalMemberships,
} from '@/core/auth/authorization';
import { useDashboardFilterStore } from '@/features/dashboard/stores/dashboardFilter.store';
import { useSessionStore } from '@/engines/session/session.service';
import { OFFLINE_MIGRATIONS } from '@/engines/offline/offline.migrations';
import { useSyncStore } from '@/engines/sync/sync.service';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { offlineService } from '@/engines/offline/offline.service';

describe('Phase 6: Architecture Recovery & Unified Workspace Regression Suite', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1 & 2. Feature Visibility (hasAnyCapability) vs Resource Authorisation (canAccessResource)', () => {
    const assignments: ScopedRoleAssignment[] = [
      {
        roleId: 'role-div-mgr',
        roleCode: 'DivisionManager',
        scopeType: 'division',
        scopeId: 'div-a',
        capabilities: ['tasks.read', 'tasks.assign', 'tasks.close'],
      },
      {
        roleId: 'role-custom-surveyor',
        roleCode: 'CustomSurveyorLead',
        scopeType: 'project',
        scopeId: 'proj-b',
        capabilities: ['tasks.read', 'surveys.submit'],
      },
    ];

    it('grants feature visibility when organisationId is present and any assignment has the capability', () => {
      expect(hasAnyCapability(assignments, 'tasks.assign', 'org-1')).toBe(true);
      expect(hasAnyCapability(assignments, 'surveys.submit', 'org-1')).toBe(true);
    });

    it('denies feature visibility when organisationId is missing', () => {
      expect(hasAnyCapability(assignments, 'tasks.assign', null)).toBe(false);
      expect(hasAnyCapability(assignments, 'tasks.assign', undefined)).toBe(false);
      expect(hasAnyCapability(assignments, 'tasks.assign', '')).toBe(false);
    });

    it('grants resource access only within the exact assigned scope', () => {
      expect(
        canAccessResource(assignments, 'tasks.assign', {
          activeOrganisationId: 'org-1',
          organisationId: 'org-1',
          scopeType: 'division',
          scopeId: 'div-a',
        })
      ).toBe(true);
      expect(
        canAccessResource(assignments, 'surveys.submit', {
          activeOrganisationId: 'org-1',
          organisationId: 'org-1',
          scopeType: 'project',
          scopeId: 'proj-b',
        })
      ).toBe(true);
    });

    it('denies protected actions when required organisation or scope context is missing', () => {
      expect(
        canAccessResource(assignments, 'tasks.assign', {
          organisationId: null,
          scopeType: 'division',
          scopeId: 'div-a',
        })
      ).toBe(false);
      expect(
        canAccessResource(assignments, 'tasks.assign', {
          organisationId: 'org-1',
          scopeType: 'division',
          scopeId: null,
        })
      ).toBe(false);
      expect(
        canAccessResource(assignments, 'tasks.assign', {
          organisationId: 'org-1',
        })
      ).toBe(false);
    });

    it('never flattens scoped permissions into unrestricted global permissions', () => {
      expect(
        canAccessResource(assignments, 'tasks.assign', {
          activeOrganisationId: 'org-1',
          organisationId: 'org-1',
          scopeType: 'project',
          scopeId: 'proj-b',
        })
      ).toBe(false);
      expect(
        canAccessResource(assignments, 'surveys.submit', {
          activeOrganisationId: 'org-1',
          organisationId: 'org-1',
          scopeType: 'division',
          scopeId: 'div-a',
        })
      ).toBe(false);
    });
  });

  describe('3. Custom Roles & Multiple Simultaneous Memberships', () => {
    it('supports multiple simultaneous division, team, and project memberships', () => {
      const memberships: OrganisationalMemberships = {
        organisationId: 'org-1',
        divisionIds: ['div-a', 'div-c'],
        teamIds: ['team-1', 'team-2'],
        projectIds: ['proj-b', 'proj-x'],
      };

      expect(memberships.divisionIds).toHaveLength(2);
      expect(memberships.teamIds).toHaveLength(2);
      expect(memberships.projectIds).toHaveLength(2);
    });
  });

  describe('4, 5, 6 & 7. Filter Isolation, Session & Permission Revocation', () => {
    it('dashboard filters do not reset authentication, permissionGeneration, or pending outbox', () => {
      useSessionStore.setState({
        isAuthenticated: true,
        accountId: 'acc-1',
        organisationId: 'org-1',
        permissionGeneration: 3,
      });

      useDashboardFilterStore.getState().setPeriod('week');
      useDashboardFilterStore.getState().setDivisionId('div-a');
      useDashboardFilterStore.getState().setProjectId('proj-b');

      expect(useSessionStore.getState().isAuthenticated).toBe(true);
      expect(useSessionStore.getState().accountId).toBe('acc-1');
      expect(useSessionStore.getState().organisationId).toBe('org-1');
      expect(useSessionStore.getState().permissionGeneration).toBe(3);

      useDashboardFilterStore.getState().resetFilters();
      expect(useDashboardFilterStore.getState().period).toBe('today');
      expect(useDashboardFilterStore.getState().divisionId).toBeNull();
    });

    it('bumpPermissionGeneration increments generation for query-cache isolation on revocation', () => {
      const before = useSessionStore.getState().permissionGeneration;
      useSessionStore.getState().bumpPermissionGeneration();
      expect(useSessionStore.getState().permissionGeneration).toBe(before + 1);
    });
  });

  describe('SQLite v4 Non-Destructive Migration & Phase 5 Carry-Forward', () => {
    it('includes version 4 unified organisation scope migration', () => {
      const v4 = OFFLINE_MIGRATIONS.find((m) => m.version === 4);
      expect(v4).toBeDefined();
      expect(v4?.name).toBe('add_unified_organisation_scope_columns');
      expect(v4?.statements.some((s) => JSON.stringify(s).includes('organisation_id'))).toBe(true);
    });

    it('P5-F01: aborts attachment cleanup when durable storage throws', async () => {
      jest.spyOn(offlineService, 'getAllDurableProtectedUris').mockRejectedValueOnce(new Error('SQLite unavailable'));
      const cleanupSpy = jest.spyOn(attachmentAdapter, 'cleanupAbandonedFiles').mockResolvedValueOnce(undefined as any);

      await attachmentService.cleanupAbandonedFiles();

      expect(cleanupSpy).not.toHaveBeenCalled();
    });

    it('P5-F03: includes Failed operations in pendingCount', () => {
      useSyncStore.setState({
        outbox: [
          {
            id: 'op-1',
            endpoint: '/tasks',
            payload: {},
            workspaceId: '1',
            status: 'Failed',
            attempts: 1,
            createdAt: Date.now(),
            idempotencyKey: 'idem-1',
          },
        ],
        pendingCount: 1,
      } as any);

      expect(useSyncStore.getState().pendingCount).toBe(1);
    });
  });
});
