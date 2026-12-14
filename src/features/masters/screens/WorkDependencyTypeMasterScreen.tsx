import React from 'react';
import { CodeNameDescOrderMasterView } from '../components/CodeNameDescOrderMasterView';
import { workDependencyTypeHooks } from '../hooks/useTaskConfigMasters';

export interface WorkDependencyTypeMasterScreenProps {
  onBack: () => void;
}

export const WorkDependencyTypeMasterScreen: React.FC<WorkDependencyTypeMasterScreenProps> = ({
  onBack,
}) => (
  <CodeNameDescOrderMasterView
    onBack={onBack}
    i18nPrefix="workDependencyType"
    testIdPrefix="work-dependency-type"
    useListQuery={workDependencyTypeHooks.useListQuery}
    useCreateMutation={workDependencyTypeHooks.useCreateMutation}
    useUpdateMutation={workDependencyTypeHooks.useUpdateMutation}
    useDeleteMutation={workDependencyTypeHooks.useDeleteMutation}
  />
);
