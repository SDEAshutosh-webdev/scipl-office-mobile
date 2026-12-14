import React from 'react';
import { Badge } from '../primitives/Badge';
import { useTranslation } from '@/i18n';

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
  const { t } = useTranslation();

  const getStatusConfig = () => {
    switch (status) {
      case 'Closed':
        return { label: t('tasks.statusClosed'), tone: 'success' as const };
      case 'InProgress':
        return { label: t('tasks.statusInProgress'), tone: 'info' as const };
      case 'Hold':
        return { label: t('tasks.statusHold'), tone: 'danger' as const };
      case 'Reopened':
        return { label: t('tasks.statusReopened'), tone: 'warning' as const };
      case 'InReview':
        return { label: t('tasks.statusInReview'), tone: 'warning' as const };
      case 'QA':
        return { label: t('tasks.statusQa'), tone: 'info' as const };
      case 'QAPassed':
        return { label: t('tasks.statusQaPassed'), tone: 'success' as const };
      case 'Assigned':
      default:
        return { label: t('tasks.statusAssigned'), tone: 'default' as const };
    }
  };

  const config = getStatusConfig();
  return <Badge label={config.label} tone={config.tone} size={size} />;
};
