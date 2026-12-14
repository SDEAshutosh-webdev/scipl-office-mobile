import React from 'react';
import type {
  CreateWorkSeverityDto,
  UpdateWorkSeverityDto,
  WorkSeverityDto,
} from '@/contracts/taskConfig';
import {
  LevelColorMasterView,
  type LevelColorItem,
  type LevelColorPayload,
} from '../components/LevelColorMasterView';
import { workSeverityHooks } from '../hooks/useTaskConfigMasters';

export interface WorkSeverityMasterScreenProps {
  onBack: () => void;
}

const mapDtoToItem = (dto: WorkSeverityDto): LevelColorItem => ({
  id: dto.id,
  code: dto.severityCode,
  name: dto.severityName,
  level: dto.severityLevel,
  colorHex: dto.colorHex,
  displayOrder: dto.displayOrder,
  isActive: dto.isActive,
});

const mapPayloadToCreate = (p: LevelColorPayload): CreateWorkSeverityDto => ({
  severityCode: p.code,
  severityName: p.name,
  severityLevel: p.level,
  colorHex: p.colorHex,
  displayOrder: p.displayOrder,
});

const mapPayloadToUpdate = (
  p: Partial<LevelColorPayload> & { isActive?: boolean }
): UpdateWorkSeverityDto => ({
  ...(p.code !== undefined ? { severityCode: p.code } : {}),
  ...(p.name !== undefined ? { severityName: p.name } : {}),
  ...(p.level !== undefined ? { severityLevel: p.level } : {}),
  ...(p.colorHex !== undefined ? { colorHex: p.colorHex } : {}),
  ...(p.displayOrder !== undefined ? { displayOrder: p.displayOrder } : {}),
  ...(p.isActive !== undefined ? { isActive: p.isActive } : {}),
});

export const WorkSeverityMasterScreen: React.FC<WorkSeverityMasterScreenProps> = ({ onBack }) => (
  <LevelColorMasterView<WorkSeverityDto>
    onBack={onBack}
    i18nPrefix="workSeverity"
    testIdPrefix="work-severity"
    mapDtoToItem={mapDtoToItem}
    mapPayloadToCreate={mapPayloadToCreate}
    mapPayloadToUpdate={mapPayloadToUpdate}
    useListQuery={workSeverityHooks.useListQuery}
    useCreateMutation={workSeverityHooks.useCreateMutation as never}
    useUpdateMutation={workSeverityHooks.useUpdateMutation as never}
    useDeleteMutation={workSeverityHooks.useDeleteMutation}
  />
);
