import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { StageTracker, StageStepItem } from '@/design-system/components/StageTracker';
import {
  getWorkflowTemplate,
  STAGE_LABELS,
  TaskWorkflowSnapshot,
} from '../workflow';

export interface WorkflowSummaryPanelProps {
  snapshot: TaskWorkflowSnapshot;
  testID?: string;
}

export const WorkflowSummaryPanel: React.FC<WorkflowSummaryPanelProps> = ({
  snapshot,
  testID,
}) => {
  const { theme } = useAppTheme();
  const template = getWorkflowTemplate(snapshot.workflowTemplateCode, snapshot.workflowVersion);

  const stageSteps: StageStepItem[] = (template?.stages ?? []).map((stageCode, idx, arr) => {
    const activeIdx = snapshot.currentStageCode ? arr.indexOf(snapshot.currentStageCode) : -1;
    let state: StageStepItem['state'] = 'pending';
    if (snapshot.lifecycleStatus === 'Closed' || (activeIdx >= 0 && idx < activeIdx)) {
      state = 'completed';
    } else if (idx === activeIdx) {
      state =
        snapshot.lifecycleStatus === 'OnHold' || snapshot.lifecycleStatus === 'Blocked'
          ? 'blocked'
          : 'active';
    }
    return {
      key: stageCode,
      label: STAGE_LABELS[stageCode] || stageCode,
      state,
    };
  });

  const lifecycleTone =
    snapshot.lifecycleStatus === 'Closed'
      ? 'success'
      : snapshot.lifecycleStatus === 'OnHold' || snapshot.lifecycleStatus === 'Blocked'
        ? 'warning'
        : snapshot.lifecycleStatus === 'Cancelled'
          ? 'danger'
          : 'info';

  return (
    <View
      testID={testID || 'workflow-summary-panel'}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <AppText variant="captionMedium" weight="700" tone="muted">
          WORKFLOW ({template?.label ?? snapshot.workflowTemplateCode} · v{snapshot.workflowVersion})
        </AppText>
        <Badge label={snapshot.lifecycleStatus} tone={lifecycleTone} size="sm" />
      </View>

      {stageSteps.length > 0 ? <StageTracker stages={stageSteps} /> : null}

      {snapshot.isStageUnresolved ? (
        <AppText testID="workflow-unresolved-stage" variant="caption" tone="warning">
          Stage unresolved from legacy status ({snapshot.legacySourceStatus}); preserved without inference.
        </AppText>
      ) : null}

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <AppText variant="caption" tone="secondary">
            Execution Progress
          </AppText>
          <AppText variant="captionMedium" weight="700">
            {snapshot.executionProgress}%
          </AppText>
        </View>
        <ProgressBar progress={snapshot.executionProgress} />
      </View>

      {snapshot.pendingRequests.holdRequest ? (
        <View
          testID="workflow-pending-hold"
          style={[styles.requestBanner, { backgroundColor: theme.accentLight }]}
        >
          <AppText variant="captionMedium" weight="700">
            Hold Request Pending: {snapshot.pendingRequests.holdRequest.reason}
          </AppText>
        </View>
      ) : null}

      {snapshot.pendingRequests.extensionRequest ? (
        <View
          testID="workflow-pending-extension"
          style={[styles.requestBanner, { backgroundColor: theme.accentLight }]}
        >
          <AppText variant="captionMedium" weight="700">
            Extension Request Pending: {snapshot.pendingRequests.extensionRequest.reason}
          </AppText>
        </View>
      ) : null}

      {snapshot.allowedActions.length > 0 ? (
        <View style={styles.actionsRow}>
          {snapshot.allowedActions.map((code) => (
            <Badge key={code} label={code} tone="default" size="sm" />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  progressSection: {
    gap: 4,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  requestBanner: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
