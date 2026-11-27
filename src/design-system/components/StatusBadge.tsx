import React from 'react';
import { Badge } from '../primitives/Badge';

export type TaskStatus =
  | 'Assigned'
  | 'InProgress'
  | 'Hold'
  | 'InReview'
  | 'QA'
  | 'QAPassed'
  | 'Closed'
  | 'Reopened';

export interface StatusBadgeProps {
  status: TaskStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'sm' }) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'Closed':
        return { label: 'Closed', tone: 'success' as const };
      case 'InProgress':
        return { label: 'In Progress', tone: 'info' as const };
      case 'Hold':
        return { label: 'On Hold', tone: 'danger' as const };
      case 'Reopened':
        return { label: 'Reopened', tone: 'warning' as const };
      case 'InReview':
        return { label: 'In Review', tone: 'warning' as const };
      case 'QA':
        return { label: 'In QA', tone: 'info' as const };
      case 'QAPassed':
        return { label: 'QA Passed', tone: 'success' as const };
      case 'Assigned':
      default:
        return { label: 'Assigned', tone: 'default' as const };
    }
  };

  const config = getStatusConfig();
  return <Badge label={config.label} tone={config.tone} size={size} />;
};
