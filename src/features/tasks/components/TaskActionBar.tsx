import React from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { AppButton } from '@/design-system/primitives/AppButton';
import { TaskActionCode } from '@/contracts/models';

export interface TaskActionBarProps {
  allowedActions: TaskActionCode[];
  onExecuteAction: (actionCode: TaskActionCode) => void;
  loading?: boolean;
}

export const TaskActionBar: React.FC<TaskActionBarProps> = ({
  allowedActions,
  onExecuteAction,
  loading = false,
}) => {
  if (allowedActions.length === 0) return null;

  const getActionConfig = (code: TaskActionCode) => {
    switch (code) {
      case 'start':
        return { label: 'Start Task', variant: 'primary' as const };
      case 'progress':
        return { label: 'Update Progress', variant: 'secondary' as const };
      case 'block':
        return { label: 'Put On Hold', variant: 'danger' as const };
      case 'resume':
        return { label: 'Resume Task', variant: 'primary' as const };
      case 'submit':
        return { label: 'Submit for Review', variant: 'primary' as const };
      case 'approveReview':
        return { label: 'Approve Review', variant: 'primary' as const };
      case 'rejectReview':
        return { label: 'Reject Review', variant: 'danger' as const };
      case 'passQA':
        return { label: 'Pass QA & Close', variant: 'primary' as const };
      case 'failQA':
        return { label: 'Fail QA', variant: 'danger' as const };
      case 'requestChanges':
        return { label: 'Request Changes', variant: 'danger' as const };
      case 'close':
        return { label: 'Close Task', variant: 'primary' as const };
      case 'reopen':
        return { label: 'Reopen Task', variant: 'secondary' as const };
      case 'reassign':
        return { label: 'Reassign', variant: 'ghost' as const };
    }
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {allowedActions.map((code) => {
        const config = getActionConfig(code);
        return (
          <AppButton
            key={code}
            label={config.label}
            variant={config.variant}
            size="md"
            onPress={() => onExecuteAction(code)}
            disabled={loading}
          />
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
