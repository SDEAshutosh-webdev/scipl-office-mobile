import React, { useState } from 'react';
import { useController, type Control } from 'react-hook-form';
import {
  MasterLookupPickerSheet,
  type MasterLookupKind,
  type MasterLookupOption,
} from './MasterLookupPickerSheet';
import { UserSelectorField } from './UserSelectorField';

export interface OrgLookupFieldsProps {
  control: Control<any>;
  divisionId?: number;
  divisionLabel: string;
  corpLabel: string;
  departmentLabel: string;
  divisionError?: string;
  initialDivisionLabel?: string | null;
  initialCorpLabel?: string | null;
  initialDepartmentLabel?: string | null;
}

export const OrgLookupFields: React.FC<OrgLookupFieldsProps> = ({
  control,
  divisionId,
  divisionLabel,
  corpLabel,
  departmentLabel,
  divisionError,
  initialDivisionLabel = null,
  initialCorpLabel = null,
  initialDepartmentLabel = null,
}) => {
  const [activeKind, setActiveKind] = useState<MasterLookupKind | null>(null);
  const [divLabel, setDivLabel] = useState<string | null>(initialDivisionLabel);
  const [corpSelLabel, setCorpSelLabel] = useState<string | null>(initialCorpLabel);
  const [deptLabel, setDeptLabel] = useState<string | null>(initialDepartmentLabel);

  const divField = useController({ control, name: 'divisionId' });
  const corpField = useController({ control, name: 'municipalCorporationId' });
  const deptField = useController({ control, name: 'departmentId' });

  const handleSelect = (option: MasterLookupOption | null) => {
    if (activeKind === 'divisions') {
      divField.field.onChange(option ? option.id : 0);
      setDivLabel(option ? `${option.label}${option.subtitle ? ` (${option.subtitle})` : ''}` : null);
      if (corpField.field.value) {
        corpField.field.onChange(null);
        setCorpSelLabel(null);
      }
    } else if (activeKind === 'municipalCorporations') {
      corpField.field.onChange(option ? option.id : null);
      setCorpSelLabel(option ? `${option.label}${option.subtitle ? ` (${option.subtitle})` : ''}` : null);
    } else if (activeKind === 'departments') {
      deptField.field.onChange(option ? option.id : null);
      setDeptLabel(option ? `${option.label}${option.subtitle ? ` (${option.subtitle})` : ''}` : null);
    }
    setActiveKind(null);
  };

  return (
    <>
      <UserSelectorField
        label={divisionLabel}
        valueLabel={divLabel ?? (divField.field.value ? `#${divField.field.value}` : null)}
        required
        hasSelection={Number(divField.field.value) > 0}
        errorMessage={divisionError}
        onPress={() => setActiveKind('divisions')}
      />
      <UserSelectorField
        label={corpLabel}
        valueLabel={corpSelLabel ?? (corpField.field.value ? `#${corpField.field.value}` : null)}
        hasSelection={Boolean(corpField.field.value)}
        onPress={() => setActiveKind('municipalCorporations')}
        onClear={() => {
          corpField.field.onChange(null);
          setCorpSelLabel(null);
        }}
      />
      <UserSelectorField
        label={departmentLabel}
        valueLabel={deptLabel ?? (deptField.field.value ? `#${deptField.field.value}` : null)}
        hasSelection={Boolean(deptField.field.value)}
        onPress={() => setActiveKind('departments')}
        onClear={() => {
          deptField.field.onChange(null);
          setDeptLabel(null);
        }}
      />

      <MasterLookupPickerSheet
        visible={activeKind !== null}
        kind={activeKind ?? 'divisions'}
        title={
          activeKind === 'municipalCorporations'
            ? corpLabel
            : activeKind === 'departments'
              ? departmentLabel
              : divisionLabel
        }
        divisionId={divisionId}
        selectedId={
          activeKind === 'municipalCorporations'
            ? corpField.field.value
            : activeKind === 'departments'
              ? deptField.field.value
              : divField.field.value
        }
        allowClear={activeKind !== 'divisions'}
        onSelect={handleSelect}
        onClose={() => setActiveKind(null)}
      />
    </>
  );
};
