export interface AuditLogItem {
  id: string;
  action: string;
  actor: string;
  target: string;
  timestampUtc: string;
  ipAddress: string;
  status: string;
}

export interface RoleDelegationItem {
  id: string;
  delegatorId: string;
  delegatorName: string;
  delegateeId: string;
  delegateeName: string;
  scope: string;
  role: string;
  validUntilUtc: string;
  active: boolean;
}

export interface CapabilityMatrixItem {
  key: string;
  label: string;
  category: 'Tasks' | 'Attendance' | 'Divisions' | 'Teams' | 'Administration' | 'General';
  granted: boolean;
  description: string;
}
