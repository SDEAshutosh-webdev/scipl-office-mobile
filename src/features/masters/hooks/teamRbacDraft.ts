import type {
  TaskSubScreenMasterDto,
  TeamRolePermissionDto,
  TeamRolePermissionItemDto,
} from '@/contracts/teamRbac';

export function buildTeamPermissionDraftMap(
  permissions: readonly TeamRolePermissionDto[],
  subScreens: readonly TaskSubScreenMasterDto[] = []
): Record<string, TeamRolePermissionItemDto> {
  const map: Record<string, TeamRolePermissionItemDto> = {};
  for (const s of subScreens) {
    const code = s.subScreenCode.toUpperCase();
    map[code] = {
      subScreenCode: code,
      subScreenName: s.name,
      canView: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canAssign: false,
      canVerify: false,
      canClose: false,
      isActive: true,
    };
  }
  for (const p of permissions) {
    const code = p.subScreenCode.toUpperCase();
    map[code] = {
      subScreenCode: code,
      subScreenName: p.subScreenName || map[code]?.subScreenName || code,
      canView: p.canView,
      canCreate: p.canCreate,
      canEdit: p.canEdit,
      canDelete: p.canDelete,
      canAssign: p.canAssign,
      canVerify: p.canVerify,
      canClose: p.canClose,
      isActive: true,
    };
  }
  return map;
}

export function computeChangedTeamPermissions(
  baselineMap: Record<string, TeamRolePermissionItemDto>,
  draftMap: Record<string, TeamRolePermissionItemDto>
): TeamRolePermissionItemDto[] {
  const changed: TeamRolePermissionItemDto[] = [];
  for (const [code, draft] of Object.entries(draftMap)) {
    const orig = baselineMap[code];
    if (
      !orig ||
      draft.canView !== orig.canView ||
      draft.canCreate !== orig.canCreate ||
      draft.canEdit !== orig.canEdit ||
      draft.canDelete !== orig.canDelete ||
      draft.canAssign !== orig.canAssign ||
      draft.canVerify !== orig.canVerify ||
      draft.canClose !== orig.canClose
    ) {
      changed.push(draft);
    }
  }
  return changed;
}

export function isActionSupportedForSubScreen(
  subScreenMeta: TaskSubScreenMasterDto | undefined,
  actionName: string
): boolean {
  if (!subScreenMeta || !Array.isArray(subScreenMeta.supportedActions) || subScreenMeta.supportedActions.length === 0) {
    return false;
  }
  const target = actionName.trim().toLowerCase();
  return subScreenMeta.supportedActions.some((a) => a.trim().toLowerCase() === target);
}

const FLAG_ACTION_LIST: ReadonlyArray<{
  key: 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canAssign' | 'canVerify' | 'canClose';
  action: string;
}> = [
  { key: 'canView', action: 'View' },
  { key: 'canCreate', action: 'Create' },
  { key: 'canEdit', action: 'Edit' },
  { key: 'canDelete', action: 'Delete' },
  { key: 'canAssign', action: 'Assign' },
  { key: 'canVerify', action: 'Verify' },
  { key: 'canClose', action: 'Close' },
];

export function validateChangedTeamPermissionsAgainstCatalogue(
  changedItems: readonly TeamRolePermissionItemDto[],
  baselineMap: Record<string, TeamRolePermissionItemDto>,
  subScreenMetaMap: Map<string, TaskSubScreenMasterDto>
): { valid: boolean; invalidSubScreens: string[] } {
  const invalidSubScreens: string[] = [];
  for (const item of changedItems) {
    const code = item.subScreenCode.toUpperCase();
    const meta = subScreenMetaMap.get(code);
    const baseline = baselineMap[code];
    for (const { key, action } of FLAG_ACTION_LIST) {
      const wasGranted = baseline?.[key] === true;
      const nowGranted = item[key] === true;
      if (nowGranted && !wasGranted && !isActionSupportedForSubScreen(meta, action)) {
        invalidSubScreens.push(code);
        break;
      }
    }
  }
  return { valid: invalidSubScreens.length === 0, invalidSubScreens };
}

export function fingerprintTeamMatrix(
  permissions: readonly TeamRolePermissionDto[],
  subScreens: readonly TaskSubScreenMasterDto[]
): string {
  const permPart = permissions
    .map(
      (p) =>
        `${p.subScreenCode}:${p.canView ? 1 : 0}${p.canCreate ? 1 : 0}${p.canEdit ? 1 : 0}${p.canDelete ? 1 : 0}${p.canAssign ? 1 : 0}${p.canVerify ? 1 : 0}${p.canClose ? 1 : 0}`
    )
    .join('|');
  const screenPart = subScreens
    .map((s) => `${s.subScreenCode}:${[...s.supportedActions].sort().join('+')}`)
    .join(',');
  return `${permPart}#${screenPart}`;
}
