import { apiClient } from '@/core/api/client';
import { Workspace } from '@/contracts/models';
import { AuditLogItem, RoleDelegationItem, CapabilityMatrixItem } from '../types/admin.types';

const ALL_SYSTEM_CAPABILITIES: Array<{
  key: string;
  label: string;
  category: CapabilityMatrixItem['category'];
  description: string;
}> = [
  { key: 'dashboard.read', label: 'View Executive Dashboard', category: 'General', description: 'Access KPI metrics and home summaries' },
  { key: 'tasks.read', label: 'Read Tasks', category: 'Tasks', description: 'Browse and inspect task details in assigned scope' },
  { key: 'tasks.assign', label: 'Direct Task Assignment', category: 'Tasks', description: 'Assign tasks to individual employees' },
  { key: 'tasks.assign_bulk', label: 'Bulk Task Assignment', category: 'Tasks', description: 'Multi-select recipients for broadcast assignment' },
  { key: 'tasks.review', label: 'Approve & Reject Reviews', category: 'Tasks', description: 'Action items in review stage' },
  { key: 'tasks.hold', label: 'Hold / Unhold Tasks', category: 'Tasks', description: 'Put tasks on hold or release them' },
  { key: 'tasks.close', label: 'Sign-off & Close Tasks', category: 'Tasks', description: 'Final QA and sign-off closure' },
  { key: 'tasks.reopen', label: 'Reopen Tasks', category: 'Tasks', description: 'Reopen closed or rejected tasks' },
  { key: 'attendance.read_scope', label: 'View Attendance Records', category: 'Attendance', description: 'Inspect check-in/out and rosters' },
  { key: 'divisions.read', label: 'View Divisions', category: 'Divisions', description: 'Drill into 9-level division hierarchy' },
  { key: 'teams.read', label: 'View Teams', category: 'Teams', description: 'Browse teams and operational units' },
  { key: 'projects.read', label: 'View Projects', category: 'General', description: 'Track capital and civil works projects' },
  { key: 'employees.read', label: 'View Employee Directory', category: 'General', description: 'Access personnel profiles and contacts' },
  { key: 'admins.manage_delegations', label: 'Manage Role Delegations', category: 'Administration', description: 'Delegate acting authority to subordinates' },
  { key: 'roles.read', label: 'Inspect Security Matrix', category: 'Administration', description: 'View capability matrix and audit trail' },
];

export class AdminRepository {
  public async getAuditLogs(): Promise<AuditLogItem[]> {
    return apiClient.get<AuditLogItem[]>('/admin/audit-logs');
  }

  public async getRoleDelegations(): Promise<RoleDelegationItem[]> {
    return apiClient.get<RoleDelegationItem[]>('/admin/delegations');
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
