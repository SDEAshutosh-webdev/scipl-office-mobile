import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { StageTracker, StageStepItem } from '@/design-system/components/StageTracker';
import { i18n } from '@/i18n';
import {
  getWorkflowTemplate,
  STAGE_LABELS,
  TaskWorkflowSnapshot,
} from '../workflow';

export interface WorkflowSummaryPanelProps {
  snapshot: TaskWorkflowSnapshot;
  onToggleChecklistItem?: (checklistItemId: string, completed: boolean) => void;
  testID?: string;
}

export const WorkflowSummaryPanel: React.FC<WorkflowSummaryPanelProps> = ({
  snapshot,
  onToggleChecklistItem,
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
    const localizedStage = i18n.t(`workflow.stages.${stageCode}`);
    return {
      key: stageCode,
      label:
        localizedStage && !localizedStage.startsWith('workflow.stages.')
          ? localizedStage
          : STAGE_LABELS[stageCode] || stageCode,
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

  const localizedLifecycle = i18n.t(`workflow.lifecycle.${snapshot.lifecycleStatus}`);
  const lifecycleLabel =
    localizedLifecycle && !localizedLifecycle.startsWith('workflow.lifecycle.')
      ? localizedLifecycle
      : snapshot.lifecycleStatus;

  return (
    <View
      testID={testID || 'workflow-summary-panel'}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <AppText variant="captionMedium" weight="700" tone="muted" maxFontSizeMultiplier={1.3}>
          {i18n.t('workflow.title').toUpperCase()} ({template?.label ?? snapshot.workflowTemplateCode} · v{snapshot.workflowVersion})
        </AppText>
        <Badge label={lifecycleLabel} tone={lifecycleTone} size="sm" />
      </View>

      {stageSteps.length > 0 ? <StageTracker stages={stageSteps} /> : null}

      {snapshot.isStageUnresolved ? (
        <AppText testID="workflow-unresolved-stage" variant="caption" tone="warning">
          {i18n.t('workflow.unresolvedStage')} ({snapshot.legacySourceStatus})
        </AppText>
      ) : null}

      {snapshot.assignmentBatchId ? (
        <AppText testID="workflow-batch-id" variant="caption" tone="muted">
          {i18n.t('workflow.batchGroup')}: {snapshot.assignmentBatchId}
        </AppText>
      ) : null}

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <AppText variant="caption" tone="secondary">
            {i18n.t('workflow.executionProgress')}
          </AppText>
          <AppText variant="captionMedium" weight="700">
            {snapshot.executionProgress}%
          </AppText>
        </View>
        <ProgressBar progress={snapshot.executionProgress} />
      </View>

      {snapshot.checklistItems && snapshot.checklistItems.length > 0 ? (
        <View testID="workflow-checklist-section" style={styles.checklistSection}>
          <AppText variant="captionMedium" weight="700" tone="muted">
            {i18n.t('workflow.checklistTitle')} ({snapshot.checklistItems.filter((i) => i.completed).length}/{snapshot.checklistItems.length})
          </AppText>
          {snapshot.checklistItems.map((item) => (
            <Pressable
              key={item.id}
              testID={`workflow-checklist-${item.id}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.completed }}
              onPress={() => onToggleChecklistItem?.(item.id, !item.completed)}
              style={styles.checklistRow}
            >
              <AppText variant="caption" weight={item.completed ? '700' : '400'}>
                {item.completed ? '☑' : '☐'} {item.label}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {snapshot.pendingRequests.holdRequest?.status === 'Pending' ? (
        <View
          testID="workflow-pending-hold"
          style={[styles.requestBanner, { backgroundColor: theme.accentLight }]}
        >
          <AppText variant="captionMedium" weight="700">
            {i18n.t('workflow.holdRequestPending')}: {snapshot.pendingRequests.holdRequest.reason}
          </AppText>
        </View>
      ) : null}

      {snapshot.pendingRequests.extensionRequest?.status === 'Pending' ? (
        <View
          testID="workflow-pending-extension"
          style={[styles.requestBanner, { backgroundColor: theme.accentLight }]}
        >
          <AppText variant="captionMedium" weight="700">
            {i18n.t('workflow.extensionRequestPending')}: {snapshot.pendingRequests.extensionRequest.reason}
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
  checklistSection: {
    gap: 4,
    paddingTop: 2,
  },
  checklistRow: {
    minHeight: 36,
    justifyContent: 'center',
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
