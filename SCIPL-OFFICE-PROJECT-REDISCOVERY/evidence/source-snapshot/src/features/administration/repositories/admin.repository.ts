import { apiClient } from '@/core/api/client';
import { ScopedRoleAssignment } from '@/core/auth/authorization';
import {
  AdminEmployeeOnboardRequest,
  AdminEmployeeRecord,
  AdminOrgUnitUpsertRequest,
  AppConfigSettings,
  AssignScopedRoleRequest,
  AuditLogItem,
  CapabilityMatrixItem,
  CreateCustomRoleRequest,
  CreateDelegationRequest,
  CustomRoleDefinition,
  DepartmentItem,
  RoleDelegationItem,
} from '../types/admin.types';

export const ALL_SYSTEM_CAPABILITIES: Array<{
  key: string;
  label: string;
  category: CapabilityMatrixItem['category'];
  description: string;
}> = [
  { key: 'dashboard.view', label: 'View Executive Dashboard', category: 'General', description: 'Access KPI metrics and home summaries' },
  { key: 'tasks.view', label: 'Read Tasks', category: 'Tasks', description: 'Browse and inspect task details in assigned scope' },
  { key: 'tasks.assign', label: 'Direct Task Assignment', category: 'Tasks', description: 'Assign tasks to individual employees' },
  { key: 'tasks.assign.bulk', label: 'Bulk Task Assignment', category: 'Tasks', description: 'Multi-select recipients for broadcast assignment' },
  { key: 'tasks.workflow.override', label: 'Override Workflow Template', category: 'Tasks', description: 'Override default task-type workflow template' },
  { key: 'tasks.priority.override', label: 'Override Suggested Priority', category: 'Tasks', description: 'Override deadline-suggested task priority' },
  { key: 'tasks.approve', label: 'Approve & Reject Reviews', category: 'Tasks', description: 'Action items in review/approval stage' },
  { key: 'tasks.close', label: 'Sign-off & Close Tasks', category: 'Tasks', description: 'Final QA and sign-off closure' },
  { key: 'tasks.reopen', label: 'Reopen Tasks', category: 'Tasks', description: 'Reopen closed or rejected tasks' },
  { key: 'attendance.view', label: 'View Attendance Records', category: 'Attendance', description: 'Inspect check-in/out and rosters' },
  { key: 'divisions.view', label: 'View Divisions', category: 'Divisions', description: 'Drill into division hierarchy' },
  { key: 'teams.view', label: 'View Teams', category: 'Teams', description: 'Browse teams and operational units' },
  { key: 'projects.view', label: 'View Projects', category: 'General', description: 'Track capital and civil works projects' },
  { key: 'employees.view', label: 'View Employee Directory', category: 'General', description: 'Access personnel profiles and contacts' },
  { key: 'employees.manage', label: 'Manage & Onboard Employees', category: 'Administration', description: 'Onboard, edit, activate and deactivate employees' },
  { key: 'org.units.manage', label: 'Manage Organisation Units', category: 'Administration', description: 'Manage divisions, departments, teams and projects' },
  { key: 'memberships.manage', label: 'Manage Memberships', category: 'Administration', description: 'Assign division, team and project memberships' },
  { key: 'roles.read', label: 'Inspect Security & Roles', category: 'Administration', description: 'View capability matrix and custom role definitions' },
  { key: 'roles.manage', label: 'Manage Custom Roles & RBAC', category: 'Administration', description: 'Create custom roles and assign scoped role bindings' },
  { key: 'delegations.manage', label: 'Manage Role Delegations', category: 'Administration', description: 'Delegate scoped authority with expiry' },
  { key: 'admins.manage_delegations', label: 'Manage Role Delegations (Legacy)', category: 'Administration', description: 'Legacy alias for delegation authority' },
  { key: 'audit.view', label: 'View Audit Trail', category: 'Administration', description: 'Inspect actor-attributed administration audit records' },
  { key: 'config.manage', label: 'Manage App Configuration', category: 'Administration', description: 'Update organisation timezone and policy settings' },
  { key: 'finance.view', label: 'View Aggregate Financial Insights', category: 'Finance', description: 'View scoped aggregate expenditure, budget utilisation, recovery, and staff cost share' },
  { key: 'finance.compare', label: 'Compare Financial Performance', category: 'Finance', description: 'Compare aggregate financial metrics across authorised scopes' },
  { key: 'finance.trends', label: 'View Financial Trends', category: 'Finance', description: 'Inspect historical aggregate financial trend series' },
];

export class AdminRepository {
  public async getAuditLogs(): Promise<AuditLogItem[]> {
    return apiClient.get<AuditLogItem[]>('/admin/audit-logs');
  }

  public async getRoleDelegations(): Promise<RoleDelegationItem[]> {
    return apiClient.get<RoleDelegationItem[]>('/admin/delegations');
  }

  public async createDelegation(req: CreateDelegationRequest): Promise<RoleDelegationItem> {
    return apiClient.post<RoleDelegationItem>('/admin/delegations', req);
  }

  public async revokeDelegation(delegationId: string): Promise<RoleDelegationItem> {
    return apiClient.patch<RoleDelegationItem>(`/admin/delegations/${delegationId}/revoke`, {});
  }

  public async getDepartments(): Promise<DepartmentItem[]> {
    return apiClient.get<DepartmentItem[]>('/admin/departments');
  }

  public async upsertOrgUnit(
    req: AdminOrgUnitUpsertRequest
  ): Promise<{ unitType: string; id: string; name: string }> {
    return apiClient.post('/admin/org-units', req);
  }

  public async deleteOrgUnit(
    unitType: AdminOrgUnitUpsertRequest['unitType'],
    id: string
  ): Promise<{ deleted: true }> {
    return apiClient.delete(`/admin/org-units/${unitType}/${id}`);
  }

  public async getAdminEmployees(): Promise<AdminEmployeeRecord[]> {
    return apiClient.get<AdminEmployeeRecord[]>('/admin/employees');
  }

  public async onboardEmployee(req: AdminEmployeeOnboardRequest): Promise<AdminEmployeeRecord> {
    return apiClient.post<AdminEmployeeRecord>('/admin/employees', req);
  }

  public async setEmployeeActivation(
    employeeId: string,
    isActive: boolean
  ): Promise<AdminEmployeeRecord> {
    return apiClient.patch<AdminEmployeeRecord>(`/admin/employees/${employeeId}/activation`, {
      isActive,
    });
  }

  public async getCustomRoles(): Promise<CustomRoleDefinition[]> {
    return apiClient.get<CustomRoleDefinition[]>('/admin/roles');
  }

  public async createCustomRole(req: CreateCustomRoleRequest): Promise<CustomRoleDefinition> {
    return apiClient.post<CustomRoleDefinition>('/admin/roles', req);
  }

  public async toggleCustomRoleStatus(
    roleId: string,
    isActive: boolean
  ): Promise<CustomRoleDefinition> {
    return apiClient.patch<CustomRoleDefinition>(`/admin/roles/${roleId}/status`, { isActive });
  }

  public async assignScopedRole(req: AssignScopedRoleRequest): Promise<ScopedRoleAssignment[]> {
    return apiClient.post<ScopedRoleAssignment[]>('/admin/role-assignments', req);
  }

  public async revokeScopedRole(
    req: AssignScopedRoleRequest
  ): Promise<ScopedRoleAssignment[]> {
    return apiClient.post<ScopedRoleAssignment[]>('/admin/role-assignments/revoke', req);
  }

  public async getEmployeePermissions(employeeId: string): Promise<ScopedRoleAssignment[]> {
    return apiClient.get<ScopedRoleAssignment[]>(`/admin/employees/${employeeId}/permissions`);
  }

  public async getAppConfig(): Promise<AppConfigSettings> {
    return apiClient.get<AppConfigSettings>('/admin/config');
  }

  public async updateAppConfig(
    patch: Partial<Omit<AppConfigSettings, 'organisationId' | 'updatedAtUtc' | 'updatedBy'>>
  ): Promise<AppConfigSettings> {
    return apiClient.patch<AppConfigSettings>('/admin/config', patch);
  }

  public async getGrantableCatalog(): Promise<{
    grantableCapabilities: string[];
    hasOrganisationScope: boolean;
    divisions: Array<{ id: string; name: string }>;
  }> {
    return apiClient.get('/admin/grantable-catalog');
  }

  public async updateEmployeeMemberships(
    employeeId: string,
    payload: {
      divisionId: string;
      divisionIds?: string[];
      teamId?: string;
      teamIds?: string[];
      projectIds?: string[];
      reportingManagerId?: string;
    }
  ): Promise<AdminEmployeeRecord> {
    return apiClient.patch<AdminEmployeeRecord>(
      `/admin/employees/${employeeId}/memberships`,
      payload
    );
  }

  public async getCapabilityMatrix(): Promise<CapabilityMatrixItem[]> {
    const profile = await apiClient.get<import('@/contracts/unifiedProfile').UnifiedUserProfile>('/me');
    const currentCapabilities = profile?.effectiveCapabilities ?? [];
    const activeCaps = new Set(currentCapabilities);

    return ALL_SYSTEM_CAPABILITIES.map((cap) => ({
      ...cap,
      granted: activeCaps.has(cap.key),
    }));
  }
}

export const adminRepository = new AdminRepository();
