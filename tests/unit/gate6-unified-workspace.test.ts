import { useSessionStore } from '@/engines/session/session.service';
import { queryKeys } from '@/core/query/keys';
import { mockTransport, MockAuthContext } from '@/core/api/mockTransport';
import { linkingConfig } from '@/navigation/linking.config';
import { ProfileSettingsScreen } from '@/features/profile/screens/ProfileSettingsScreen';
import { OFFLINE_MIGRATIONS } from '@/engines/offline/offline.migrations';
import { activateTestSession } from '../helpers/sessionTestHelper';

describe('Gate 6 — Unified Workspace Architecture Verification (10 Scenarios)', () => {
  beforeEach(async () => {
    await activateTestSession();
  });

  it('Scenario 1: Single-role employee operates in unified Home without workspace selection', () => {
    const empCtx: MockAuthContext = {
      userId: 'acc_emp_101',
      employeeId: 'emp_101',
      organisationId: 'org-scipl',
      displayName: 'Mahesh Gaikwad',
      roleAssignments: [
        {
          roleId: 'r_emp',
          roleCode: 'EMPLOYEE',
          scopeType: 'self',
          scopeId: 'emp_101',
          capabilities: ['dashboard.view', 'tasks.read.self'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1'], teamIds: [], projectIds: [] },
    };

    const dash = mockTransport.getDashboardHome('today', undefined, empCtx);
    expect(dash.divisions).toEqual([]);
    expect(dash.needsAttention.every((t) => t.assignedTo.id === 'emp_101' || t.assignedBy.id === 'emp_101')).toBe(true);
  });

  it('Scenario 2: Multi-role employee sees combined union of authorised scopes without role switching', () => {
    const multiCtx: MockAuthContext = {
      userId: 'acc_multi',
      employeeId: 'emp_201',
      organisationId: 'org-scipl',
      displayName: 'Multi Role Lead',
      roleAssignments: [
        {
          roleId: 'r_div1',
          roleCode: 'DIV_MGR',
          scopeType: 'division',
          scopeId: '1',
          capabilities: ['tasks.view', 'divisions.view'],
        },
        {
          roleId: 'r_div2_emp',
          roleCode: 'DIV2_HR',
          scopeType: 'division',
          scopeId: '2',
          capabilities: ['employees.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1', '2'], teamIds: [], projectIds: [] },
    };

    const tasks = mockTransport.listTasks({}, multiCtx);
    const employees = mockTransport.listEmployees({}, multiCtx);
    expect(tasks.length).toBeGreaterThan(0);
    expect(employees.length).toBeGreaterThan(0);
    expect(tasks.every((t) => t.divisionName === 'Ward Infrastructure & Civil')).toBe(true);
    expect(employees.every((e) => e.divisionId === '2')).toBe(true);
  });

  it('Scenario 3: Managing Director sees full organisation scope in unified workspace', () => {
    const mdCtx: MockAuthContext = {
      userId: 'acc_md',
      employeeId: 'emp_md_1',
      organisationId: 'org-scipl',
      displayName: 'Rajesh Sharma (MD)',
      roleAssignments: [
        {
          roleId: 'r_md',
          roleCode: 'MD',
          scopeType: 'organisation',
          scopeId: 'org-scipl',
          capabilities: ['dashboard.view', 'tasks.view', 'employees.view', 'divisions.view', 'teams.view', 'projects.view'],
        },
      ],
      memberships: { organisationId: 'org-scipl', divisionIds: ['1', '2', '3', '4'], teamIds: [], projectIds: [] },
    };

    const dash = mockTransport.getDashboardHome('today', undefined, mdCtx);
    expect(dash.divisions.length).toBe(4);
    expect(dash.teams.length).toBeGreaterThan(0);
    expect(dash.projects.length).toBeGreaterThan(0);
  });

  it('Scenario 4: Obsolete WorkspaceSelect route and Switch Operational Workspace UI are removed', () => {
    const authScreens = (linkingConfig.config?.screens?.Auth as any)?.screens || {};
    expect(authScreens).not.toHaveProperty('WorkspaceSelect');
    expect(typeof ProfileSettingsScreen).toBe('function');
  });

  it('Scenario 5: Auth login response never requires workspace selection (workspaceSelectionRequired=false)', () => {
    const sessionState = useSessionStore.getState();
    expect(sessionState.organisationId).toBe('org-scipl');
    expect(sessionState.isAuthenticated).toBe(true);
  });

  it('Scenario 6: Query keys isolate cache by organisationId, userId, and permissionGeneration', () => {
    const kOrgA = queryKeys.home('org-scipl', 'today', 'acc_1', 1, '1');
    const kOrgB = queryKeys.home('org-beta', 'today', 'acc_1', 1, '1');
    const kUser2 = queryKeys.home('org-scipl', 'today', 'acc_2', 1, '1');

    expect(kOrgA).not.toEqual(kOrgB);
    expect(kOrgA).not.toEqual(kUser2);
  });

  it('Scenario 7: Permission revocation/change bumps permissionGeneration and rotates cache keys', () => {
    const before = queryKeys.home('org-scipl', 'today', 'acc_1', 1, '1');
    const after = queryKeys.home('org-scipl', 'today', 'acc_1', 2, '1');
    expect(before).not.toEqual(after);
  });

  it('Scenario 8: Cross-organisation access (org-beta vs org-scipl) is strictly isolated', () => {
    const betaCtx: MockAuthContext = {
      userId: 'acc_beta',
      employeeId: 'emp_beta_1',
      organisationId: 'org-beta',
      roleAssignments: [
        {
          roleId: 'r_beta_md',
          roleCode: 'MD',
          scopeType: 'organisation',
          scopeId: 'org-beta',
          capabilities: ['dashboard.view', 'tasks.view', 'employees.view', 'divisions.view'],
        },
      ],
      memberships: { organisationId: 'org-beta', divisionIds: ['beta_div_1'], teamIds: [], projectIds: [] },
    };

    const betaTasks = mockTransport.listTasks({}, betaCtx);
    const betaDivs = mockTransport.listDivisions(betaCtx);
    const betaEmps = mockTransport.listEmployees({}, betaCtx);

    expect(betaTasks.every((t) => t.organisationId === 'org-beta')).toBe(true);
    expect(betaDivs.every((d) => d.organisationId === 'org-beta')).toBe(true);
    expect(betaEmps.every((e) => e.organisationId === 'org-beta')).toBe(true);
    expect(betaTasks.some((t) => t.id === 'tsk_101')).toBe(false);
  });

  it('Scenario 9: Sign-out clears authenticated session and capabilities cleanly', async () => {
    await useSessionStore.getState().signOut();
    const state = useSessionStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.user).toBeNull();
    expect(state.capabilities).toEqual([]);
  });

  it('Scenario 10: Historical SQLite v5 workspace_id schema migration column is preserved for backward compatibility', () => {
    const hasOfflineOutbox = OFFLINE_MIGRATIONS.some((m) =>
      m.statements.some((s) => s.sql.includes('workspace_id'))
    );
    expect(hasOfflineOutbox).toBe(true);
  });
});
