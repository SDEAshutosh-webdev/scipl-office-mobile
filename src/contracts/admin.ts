export type AdminScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';

export interface AuditLogItem {
  id: string;
  organisationId?: string;
  action: string;
  actor: string;
  actorAccountId?: string;
  actorEmployeeId?: string;
  target: string;
  targetType?:
    | 'Division'
    | 'Department'
    | 'Team'
    | 'Project'
    | 'Employee'
    | 'Role'
    | 'Delegation'
    | 'Config';
  targetId?: string;
  timestampUtc: string;
  ipAddress: string;
  status: string;
  isDevFixture?: boolean;
}

export interface RoleDelegationItem {
  id: string;
  organisationId?: string;
  delegatorId: string;
  delegatorName: string;
  delegateeId: string;
  delegateeName: string;
  scope: string;
  scopeType?: AdminScopeType;
  scopeId?: string;
  role: string;
  delegatedCapabilities?: string[];
  startsAtUtc?: string;
  validUntilUtc: string;
  active: boolean;
  revokedAtUtc?: string;
}

export interface CreateDelegationRequest {
  delegateeId: string;
  role: string;
  delegatedCapabilities: string[];
  scopeType: AdminScopeType;
  scopeId: string;
  startsAtUtc: string;
  validUntilUtc: string;
}

export interface CapabilityMatrixItem {
  key: string;
  label: string;
  category: 'Tasks' | 'Attendance' | 'Divisions' | 'Teams' | 'Administration' | 'Finance' | 'General';
  granted: boolean;
  description: string;
}

export interface DepartmentItem {
  id: string;
  organisationId: string;
  name: string;
  code: string;
  divisionId: string;
  divisionName: string;
  headEmployeeId?: string;
  headName?: string;
  isActive: boolean;
}

export interface AdminOrgUnitUpsertRequest {
  unitType: 'division' | 'department' | 'team' | 'project';
  id?: string;
  name: string;
  code?: string;
  divisionId?: string;
  leaderId?: string;
  isActive?: boolean;
}

export interface AdminEmployeeOnboardRequest {
  employeeCode: string;
  name: string;
  designation: string;
  phone: string;
  email?: string;
  divisionId: string;
  divisionIds?: string[];
  teamId?: string;
  teamIds?: string[];
  projectIds?: string[];
  reportingManagerId?: string;
  createAccount: boolean;
  roleAssignments?: Array<{
    roleId: string;
    scopeType: AdminScopeType;
    scopeId: string;
  }>;
}

export interface AdminEmployeeRecord {
  id: string;
  organisationId: string;
  employeeCode: string;
  name: string;
  designation: string;
  phone?: string;
  email?: string;
  divisionId: string;
  divisionName: string;
  divisionIds?: string[];
  teamId?: string;
  teamName?: string;
  teamIds?: string[];
  projectIds: string[];
  reportingManagerId?: string;
  reportingManagerName?: string;
  isActive: boolean;
  accountId?: string;
  accountStatus?: 'Active' | 'Deactivated' | 'None';
  verificationStatus: 'Pending' | 'Verified';
}

export interface CustomRoleDefinition {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  description?: string;
  capabilities: string[];
  isSystemRole: boolean;
  isActive: boolean;
}

export interface CreateCustomRoleRequest {
  code: string;
  name: string;
  description?: string;
  capabilities: string[];
}

export interface AssignScopedRoleRequest {
  employeeId: string;
  roleId: string;
  scopeType: AdminScopeType;
  scopeId: string;
}

export interface AppConfigSettings {
  organisationId: string;
  organisationName: string;
  timeZone: string;
  defaultLanguage: 'en' | 'mr';
  requireBiometricForApprovals: boolean;
  allowOfflineTaskDrafts: boolean;
  updatedAtUtc: string;
  updatedBy: string;
}
