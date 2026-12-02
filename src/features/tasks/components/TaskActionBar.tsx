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

  const ACTION_CONFIG: Record<
    TaskActionCode,
    { label: string; variant: 'primary' | 'secondary' | 'danger' | 'ghost' }
  > = {
    accept: { label: 'Accept Task', variant: 'primary' },
    start: { label: 'Start Task', variant: 'primary' },
    progress: { label: 'Update Progress', variant: 'secondary' },
    block: { label: 'Mark Blocked', variant: 'danger' },
    unblock: { label: 'Unblock', variant: 'primary' },
    hold: { label: 'Put On Hold', variant: 'danger' },
    requestHold: { label: 'Request Hold', variant: 'secondary' },
    approveHold: { label: 'Approve Hold', variant: 'danger' },
    denyHold: { label: 'Deny Hold', variant: 'secondary' },
    resume: { label: 'Resume Task', variant: 'primary' },
    submit: { label: 'Submit for Review', variant: 'primary' },
    pass: { label: 'Approve Stage', variant: 'primary' },
    reject: { label: 'Request Changes', variant: 'danger' },
    approveReview: { label: 'Approve Review', variant: 'primary' },
    rejectReview: { label: 'Reject Review', variant: 'danger' },
    passQA: { label: 'Pass QA & Close', variant: 'primary' },
    failQA: { label: 'Fail QA', variant: 'danger' },
    requestChanges: { label: 'Request Changes', variant: 'danger' },
    close: { label: 'Close Task', variant: 'primary' },
    reopen: { label: 'Reopen Task', variant: 'secondary' },
    reassign: { label: 'Reassign', variant: 'ghost' },
    requestExtension: { label: 'Request Extension', variant: 'secondary' },
    approveExtension: { label: 'Approve Extension', variant: 'primary' },
    denyExtension: { label: 'Deny Extension', variant: 'danger' },
    extend: { label: 'Extend Deadline', variant: 'secondary' },
    check: { label: 'Update Checklist', variant: 'secondary' },
    attach: { label: 'Add Evidence', variant: 'secondary' },
    comment: { label: 'Comment', variant: 'ghost' },
    remind: { label: 'Send Reminder', variant: 'ghost' },
    stopRepeat: { label: 'Stop Repeat', variant: 'danger' },
    cancel: { label: 'Cancel Task', variant: 'danger' },
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {allowedActions.map((code) => {
        const config = ACTION_CONFIG[code] || { label: code, variant: 'secondary' as const };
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
