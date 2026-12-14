import React from 'react';
import { CodeNameDescOrderMasterView } from '../components/CodeNameDescOrderMasterView';
import { workItemTypeHooks } from '../hooks/useTaskConfigMasters';

export interface WorkItemTypeMasterScreenProps {
  onBack: () => void;
}

export const WorkItemTypeMasterScreen: React.FC<WorkItemTypeMasterScreenProps> = ({ onBack }) => (
  <CodeNameDescOrderMasterView
    onBack={onBack}
    i18nPrefix="workItemType"
    testIdPrefix="work-item-type"
    useListQuery={workItemTypeHooks.useListQuery}
    useCreateMutation={workItemTypeHooks.useCreateMutation}
    useUpdateMutation={workItemTypeHooks.useUpdateMutation}
    useDeleteMutation={workItemTypeHooks.useDeleteMutation}
  />
);
