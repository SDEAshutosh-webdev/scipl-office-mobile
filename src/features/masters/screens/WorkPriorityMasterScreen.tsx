import React from 'react';
import type {
  CreateWorkPriorityDto,
  UpdateWorkPriorityDto,
  WorkPriorityDto,
} from '@/contracts/taskConfig';
import {
  LevelColorMasterView,
  type LevelColorItem,
  type LevelColorPayload,
} from '../components/LevelColorMasterView';
import { workPriorityHooks } from '../hooks/useTaskConfigMasters';

export interface WorkPriorityMasterScreenProps {
  onBack: () => void;
}

const mapDtoToItem = (dto: WorkPriorityDto): LevelColorItem => ({
  id: dto.id,
  code: dto.priorityCode,
  name: dto.priorityName,
  level: dto.priorityLevel,
  colorHex: dto.colorHex,
  displayOrder: dto.displayOrder,
  isActive: dto.isActive,
});

const mapPayloadToCreate = (p: LevelColorPayload): CreateWorkPriorityDto => ({
  priorityCode: p.code,
  priorityName: p.name,
  priorityLevel: p.level,
  colorHex: p.colorHex,
  displayOrder: p.displayOrder,
});

const mapPayloadToUpdate = (
  p: Partial<LevelColorPayload> & { isActive?: boolean }
): UpdateWorkPriorityDto => ({
  ...(p.code !== undefined ? { priorityCode: p.code } : {}),
  ...(p.name !== undefined ? { priorityName: p.name } : {}),
  ...(p.level !== undefined ? { priorityLevel: p.level } : {}),
  ...(p.colorHex !== undefined ? { colorHex: p.colorHex } : {}),
  ...(p.displayOrder !== undefined ? { displayOrder: p.displayOrder } : {}),
  ...(p.isActive !== undefined ? { isActive: p.isActive } : {}),
});

export const WorkPriorityMasterScreen: React.FC<WorkPriorityMasterScreenProps> = ({ onBack }) => (
  <LevelColorMasterView<WorkPriorityDto>
    onBack={onBack}
    i18nPrefix="workPriority"
    testIdPrefix="work-priority"
    mapDtoToItem={mapDtoToItem}
    mapPayloadToCreate={mapPayloadToCreate}
    mapPayloadToUpdate={mapPayloadToUpdate}
    useListQuery={workPriorityHooks.useListQuery}
    useCreateMutation={workPriorityHooks.useCreateMutation as never}
    useUpdateMutation={workPriorityHooks.useUpdateMutation as never}
    useDeleteMutation={workPriorityHooks.useDeleteMutation}
  />
);
