import {
  WorkflowStageCode,
  WorkflowTemplateCode,
  WorkflowTemplateDefinition,
} from './workflow.types';

export const STAGE_LABELS: Record<WorkflowStageCode, string> = {
  assigned: 'Assigned',
  accepted: 'Accepted',
  working: 'In Progress',
  review: 'Review Pending',
  qa: 'QA Pending',
  qc: 'QC Pending',
  approval: 'Approval Pending',
  verification: 'Verification Pending',
  closed: 'Closed',
  cancelled: 'Cancelled',
};

const STANDARD_STAGE_CAPABILITIES: Partial<Record<WorkflowStageCode, readonly string[]>> = {
  review: ['tasks.review', 'tasks.approve'],
  qa: ['tasks.qa', 'tasks.approve'],
  qc: ['tasks.qc', 'tasks.approve'],
  approval: ['tasks.approve'],
  verification: ['tasks.verify', 'tasks.approve'],
};

/**
 * Versioned workflow template registry matching V58 prototype stage sequences.
 * Keyed by `${code}@v${version}` so existing tasks retain their pinned version
 * even when newer template versions are published.
 */
export const WORKFLOW_TEMPLATE_REGISTRY: Record<string, WorkflowTemplateDefinition> = {
  'general@v1': {
    code: 'general',
    version: 1,
    label: 'General',
    stages: ['assigned', 'accepted', 'working', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
  'office@v1': {
    code: 'office',
    version: 1,
    label: 'Office administration',
    stages: ['assigned', 'accepted', 'working', 'approval', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
  'it@v1': {
    code: 'it',
    version: 1,
    label: 'IT development',
    stages: ['assigned', 'accepted', 'working', 'review', 'qa', 'approval', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
  'qa@v1': {
    code: 'qa',
    version: 1,
    label: 'QA testing',
    stages: ['assigned', 'accepted', 'working', 'review', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
  'survey@v1': {
    code: 'survey',
    version: 1,
    label: 'Field survey',
    stages: ['assigned', 'accepted', 'working', 'qc', 'approval', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
  'support@v1': {
    code: 'support',
    version: 1,
    label: 'IT support',
    stages: ['assigned', 'accepted', 'working', 'verification', 'closed'],
    stageCapabilities: STANDARD_STAGE_CAPABILITIES,
  },
};

export const LATEST_TEMPLATE_VERSION: Record<WorkflowTemplateCode, number> = {
  general: 1,
  office: 1,
  it: 1,
  qa: 1,
  survey: 1,
  support: 1,
};

export function getWorkflowTemplate(
  code: WorkflowTemplateCode,
  version: number
): WorkflowTemplateDefinition | null {
  return WORKFLOW_TEMPLATE_REGISTRY[`${code}@v${version}`] ?? null;
}

export function getLatestWorkflowTemplate(
  code: WorkflowTemplateCode
): WorkflowTemplateDefinition {
  const version = LATEST_TEMPLATE_VERSION[code];
  return WORKFLOW_TEMPLATE_REGISTRY[`${code}@v${version}`];
}

export function getNextStageInTemplate(
  template: WorkflowTemplateDefinition,
  currentStage: WorkflowStageCode
): WorkflowStageCode | null {
  const idx = template.stages.indexOf(currentStage);
  if (idx < 0 || idx >= template.stages.length - 1) {
    return null;
  }
  return template.stages[idx + 1];
}
