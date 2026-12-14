import React from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { AppButton } from '@/design-system/primitives/AppButton';
import { TaskActionCode } from '@/contracts/models';
import { TranslationKey, useTranslation } from '@/i18n';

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
  const { t } = useTranslation();
  if (allowedActions.length === 0) return null;

  const ACTION_CONFIG: Record<
    TaskActionCode,
    { labelKey: TranslationKey; variant: 'primary' | 'secondary' | 'danger' | 'ghost' }
  > = {
    accept: { labelKey: 'tasks.actions.accept', variant: 'primary' },
    start: { labelKey: 'tasks.actions.start', variant: 'primary' },
    progress: { labelKey: 'tasks.actions.progress', variant: 'secondary' },
    block: { labelKey: 'tasks.actions.block', variant: 'danger' },
    unblock: { labelKey: 'tasks.actions.unblock', variant: 'primary' },
    hold: { labelKey: 'tasks.actions.hold', variant: 'danger' },
    requestHold: { labelKey: 'tasks.actions.requestHold', variant: 'secondary' },
    approveHold: { labelKey: 'tasks.actions.approveHold', variant: 'danger' },
    denyHold: { labelKey: 'tasks.actions.denyHold', variant: 'secondary' },
    resume: { labelKey: 'tasks.actions.resume', variant: 'primary' },
    submit: { labelKey: 'tasks.actions.submit', variant: 'primary' },
    pass: { labelKey: 'tasks.actions.pass', variant: 'primary' },
    reject: { labelKey: 'tasks.actions.reject', variant: 'danger' },
    approveReview: { labelKey: 'tasks.actions.approveReview', variant: 'primary' },
    rejectReview: { labelKey: 'tasks.actions.rejectReview', variant: 'danger' },
    passQA: { labelKey: 'tasks.actions.passQA', variant: 'primary' },
    failQA: { labelKey: 'tasks.actions.failQA', variant: 'danger' },
    requestChanges: { labelKey: 'tasks.actions.requestChanges', variant: 'danger' },
    close: { labelKey: 'tasks.actions.close', variant: 'primary' },
    reopen: { labelKey: 'tasks.actions.reopen', variant: 'secondary' },
    reassign: { labelKey: 'tasks.actions.reassign', variant: 'ghost' },
    requestExtension: { labelKey: 'tasks.actions.requestExtension', variant: 'secondary' },
    approveExtension: { labelKey: 'tasks.actions.approveExtension', variant: 'primary' },
    denyExtension: { labelKey: 'tasks.actions.denyExtension', variant: 'danger' },
    extend: { labelKey: 'tasks.actions.extend', variant: 'secondary' },
    check: { labelKey: 'tasks.actions.check', variant: 'secondary' },
    attach: { labelKey: 'tasks.actions.attach', variant: 'secondary' },
    comment: { labelKey: 'tasks.actions.comment', variant: 'ghost' },
    remind: { labelKey: 'tasks.actions.remind', variant: 'ghost' },
    stopRepeat: { labelKey: 'tasks.actions.stopRepeat', variant: 'danger' },
    cancel: { labelKey: 'tasks.actions.cancel', variant: 'danger' },
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {allowedActions.map((code) => {
        const config = ACTION_CONFIG[code];
        return (
          <AppButton
            key={code}
            label={config ? t(config.labelKey) : code}
            variant={config ? config.variant : 'secondary'}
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
