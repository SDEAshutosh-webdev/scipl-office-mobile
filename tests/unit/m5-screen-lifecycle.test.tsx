import React from 'react';

const mockHookState = {
  slots: [] as unknown[],
  effectDeps: [] as Array<readonly unknown[] | undefined>,
  cursor: 0,
};

function resetHooks() {
  mockHookState.slots.length = 0;
  mockHookState.effectDeps.length = 0;
  mockHookState.cursor = 0;
}

function mockDepsChanged(a: readonly unknown[] | undefined, b: readonly unknown[] | undefined): boolean {
  if (!a || !b) return true;
  if (a.length !== b.length) return true;
  return a.some((v, i) => !Object.is(v, b[i]));
}

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = typeof init === 'function' ? (init as () => unknown)() : init;
      }
      const setState = (val: unknown) => {
        mockHookState.slots[idx] = typeof val === 'function' ? val(mockHookState.slots[idx]) : val;
      };
      return [mockHookState.slots[idx], setState];
    },
    useRef: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = { current: init };
      }
      return mockHookState.slots[idx];
    },
    useEffect: (fn: () => void, deps?: readonly unknown[]) => {
      const idx = mockHookState.cursor++;
      const prev = mockHookState.effectDeps[idx];
      if (mockDepsChanged(prev, deps)) {
        mockHookState.effectDeps[idx] = deps ? [...deps] : undefined;
        fn();
      }
    },
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useDebugValue: () => undefined,
    useLayoutEffect: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => {
  const { lightColors } = require('@/design-system/tokens/colors');
  const { spacing } = require('@/design-system/tokens/spacing');
  const { typography } = require('@/design-system/tokens/typography');
  const { radius } = require('@/design-system/tokens/radius');
  const { motion, hitTargets } = require('@/design-system/tokens/motion');
  const { elevation } = require('@/design-system/tokens/elevation');
  return {
    ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
    useAppTheme: () => ({
      theme: lightColors,
      mode: 'light',
      isDark: false,
      setMode: jest.fn(),
      spacing,
      typography,
      radius,
      motion,
      hitTargets,
      elevation,
    }),
  };
});

import { useSessionStore } from '@/engines/session/session.service';
import * as teamRbacHooks from '@/features/masters/hooks/useTeamRbac';
import { TeamRolePermissionsScreen } from '@/features/masters/screens/TeamRolePermissionsScreen';
import { TeamMemberRoleMasterScreen } from '@/features/masters/screens/TeamMemberRoleMasterScreen';
import { TeamRolePermissionRow } from '@/features/masters/components/TeamRolePermissionRow';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FormError } from '@/design-system/forms/FormError';
import { FormSearchSelect } from '@/design-system/forms/FormSearchSelect';
import en from '@/i18n/en.json';

function collectElements(
  node: unknown,
  out: Array<{ type: unknown; props: Record<string, unknown> }> = []
) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) {
    node.forEach((c) => collectElements(c, out));
    return out;
  }
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (el.props) {
    out.push({ type: el.type, props: el.props });
    if (el.props.children) collectElements(el.props.children, out);
  }
  return out;
}

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (node && typeof node === 'object') {
    const el = node as { props?: Record<string, unknown> };
    return el.props?.children ? collectText(el.props.children) : '';
  }
  return '';
}

function renderLoop(renderFn: () => unknown, maxPass = 4) {
  let tree: unknown;
  for (let i = 0; i < maxPass; i++) {
    mockHookState.cursor = 0;
    tree = renderFn();
  }
  return tree;
}

describe('M5 Screen Lifecycle & Permission Matrix Tests', () => {
  const sampleMatrix = [
    {
      roleId: 1,
      roleCode: 'LEAD',
      roleName: 'Team Lead',
      displayOrder: 1,
      permissions: [
        {
          id: 10,
          teamMemberRoleId: 1,
          roleCode: 'LEAD',
          roleName: 'Team Lead',
          subScreenCode: 'TASK_BOARD',
          subScreenName: 'Task Board',
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canAssign: true,
          canVerify: false,
          canClose: false,
          isActive: true,
        },
        {
          id: 11,
          teamMemberRoleId: 1,
          roleCode: 'LEAD',
          roleName: 'Team Lead',
          subScreenCode: 'QA_GATE',
          subScreenName: 'QA Gate',
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canAssign: false,
          canVerify: false,
          canClose: false,
          isActive: true,
        },
      ],
    },
    {
      roleId: 2,
      roleCode: 'DEV',
      roleName: 'Developer',
      displayOrder: 2,
      permissions: [
        {
          id: 12,
          teamMemberRoleId: 2,
          roleCode: 'DEV',
          roleName: 'Developer',
          subScreenCode: 'TASK_BOARD',
          subScreenName: 'Task Board',
          canView: true,
          canCreate: true,
          canEdit: false,
          canDelete: false,
          canAssign: false,
          canVerify: false,
          canClose: false,
          isActive: true,
        },
      ],
    },
  ];

  const sampleSubScreens = [
    {
      subScreenCode: 'TASK_BOARD',
      name: 'Task Board',
      routePath: '/tasks/board',
      module: 'TASKS',
      supportedActions: ['View', 'Create', 'Assign'],
    },
    {
      subScreenCode: 'QA_GATE',
      name: 'QA Gate',
      routePath: '/tasks/qa',
      module: 'TASKS',
      supportedActions: ['View', 'Verify'],
    },
  ];

  beforeEach(() => {
    resetHooks();
    jest.restoreAllMocks();
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      organisationId: '1',
      accountId: 'acc-super',
      roleAssignments: [
        {
          roleId: '1',
          roleCode: 'SUPER_ADMIN',
          roleName: 'Super Admin',
          scopeType: 'organisation',
          scopeId: '1',
          capabilities: [],
        },
      ],
    });
  });

  it('1, 2, 3, 4: submits only modified rows, preserves unsaved edits across refetch, and protects role switch + back navigation', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(sampleMatrix[0]);
    let matrixData = sampleMatrix;
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockImplementation(
      () => ({ data: matrixData, isLoading: false, isError: false, error: null, refetch: jest.fn() }) as never
    );
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockImplementation(
      () => ({ data: sampleSubScreens, isLoading: false, isError: false, error: null, refetch: jest.fn() }) as never
    );
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockImplementation(
      () => ({ mutateAsync, isPending: false }) as never
    );

    const onBack = jest.fn();
    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));
    let els = collectElements(tree);

    // Toggle QA_GATE.canVerify = true (leaving TASK_BOARD untouched)
    const qaRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    expect(qaRow).toBeDefined();
    (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);

    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));
    els = collectElements(tree);

    // 2. Background refetch changes server matrix for LEAD while dirty -> unsaved edit survives & conflict banner appears
    matrixData = [
      {
        ...sampleMatrix[0],
        permissions: [
          { ...sampleMatrix[0].permissions[0], canCreate: true },
          sampleMatrix[0].permissions[1],
        ],
      },
      sampleMatrix[1],
    ];
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));
    els = collectElements(tree);
    expect(collectText(tree)).toContain(en.masters.permissions.serverConflictNotice);
    const qaAfterRefetch = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    expect((qaAfterRefetch!.props.draft as { canVerify: boolean }).canVerify).toBe(true);

    // 3. Switching role while dirty opens ConfirmationDialog without switching immediately
    const select = els.find((e) => e.type === FormSearchSelect);
    (select!.props.onSelect as (opt: { id: string }) => void)({ id: '2' });
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));
    els = collectElements(tree);
    let dialog = els.find((e) => e.type === ConfirmationDialog);
    expect(dialog!.props.visible).toBe(true);
    (dialog!.props.onCancel as () => void)();
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));

    // 4. Back navigation while dirty opens ConfirmationDialog without calling onBack
    els = collectElements(tree);
    const backBtn = els.find((e) => e.props.testID === 'team-perm-back');
    (backBtn!.props.onPress as () => void)();
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));
    els = collectElements(tree);
    dialog = els.find((e) => e.type === ConfirmationDialog);
    expect(dialog!.props.visible).toBe(true);
    expect(onBack).not.toHaveBeenCalled();
    (dialog!.props.onCancel as () => void)();
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack, initialRoleId: 1 }));

    // 1. Save submits ONLY modified row (QA_GATE), not TASK_BOARD
    els = collectElements(tree);
    const saveBtn = els.find((e) => e.props.testID === 'team-perm-save');
    await (saveBtn!.props.onPress as () => Promise<void>)();
    expect(mutateAsync).toHaveBeenCalledWith({
      roleId: 1,
      dto: {
        roleId: 1,
        permissions: [expect.objectContaining({ subScreenCode: 'QA_GATE', canVerify: true })],
      },
    });
  });

  it('5. Late save response cannot overwrite another role draft', async () => {
    let resolveSave!: (v: unknown) => void;
    const mutateAsync = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);

    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    let els = collectElements(tree);
    const qaRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);

    const saveBtn = els.find((e) => e.props.testID === 'team-perm-save');
    const savePromise = (saveBtn!.props.onPress as () => Promise<void>)();

    // Switch role to DEV (roleId 2) while save is still in flight
    const select = els.find((e) => e.type === FormSearchSelect);
    (select!.props.onSelect as (opt: { id: string }) => void)({ id: '2' });
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);
    const dialog = els.find((e) => e.type === ConfirmationDialog);
    (dialog!.props.onConfirm as () => void)();
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));

    // Resolve late save response for role 1
    resolveSave(sampleMatrix[0]);
    await savePromise;
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);

    // Active role remains DEV (2), and QA_GATE from role 1 did not leak into DEV's baseline/draft
    const activeSelect = els.find((e) => e.type === FormSearchSelect);
    expect(activeSelect!.props.selectedId).toBe('2');
    const devTaskRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'TASK_BOARD');
    expect((devTaskRow!.props.draft as { canCreate: boolean }).canCreate).toBe(true);
  });

  it('6. Missing or failed sub-screen catalogue cannot enable unsupported permissions', () => {
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Catalogue failed'),
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const errorTree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    const errorEls = collectElements(errorTree);
    expect(errorEls.some((e) => e.type === ErrorState)).toBe(true);
    expect(errorEls.some((e) => e.type === TeamRolePermissionRow)).toBe(false);

    // Empty supportedActions -> cannot enable unsupported permissions, only turn off existing grants
    const onToggle = jest.fn();
    const rowTree = TeamRolePermissionRow({
      subScreenCode: 'CUSTOM',
      subScreenName: 'Custom Screen',
      subScreenMeta: {
        subScreenCode: 'CUSTOM',
        name: 'Custom Screen',
        routePath: '/custom',
        module: 'TASKS',
        supportedActions: [],
      },
      draft: {
        subScreenCode: 'CUSTOM',
        subScreenName: 'Custom Screen',
        canView: true,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canAssign: false,
        canVerify: false,
        canClose: false,
        isActive: true,
      },
      isDirty: false,
      readOnly: false,
      onToggle,
    });
    const rowEls = collectElements(rowTree);
    const viewSwitch = rowEls.find((e) => e.props.testID === 'team-perm-CUSTOM-canView');
    const createSwitch = rowEls.find((e) => e.props.testID === 'team-perm-CUSTOM-canCreate');
    expect(viewSwitch).toBeDefined();
    expect(createSwitch).toBeUndefined();
    (viewSwitch!.props.onValueChange as (v: boolean) => void)(false);
    expect(onToggle).toHaveBeenCalledWith('CUSTOM', 'canView', false);
  });

  it('7. Inactive role hides permissions shortcut and shows unavailable notice on direct navigation', () => {
    jest.spyOn(teamRbacHooks, 'useTeamMemberRolesListQuery').mockReturnValue({
      data: {
        items: [
          {
            id: 9,
            roleCode: 'OLD_ROLE',
            roleName: 'Inactive Role',
            description: null,
            colorHex: '#94A3B8',
            displayOrder: 9,
            isActive: false,
          },
        ],
        totalCount: 1,
        pageNumber: 1,
        pageSize: 20,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useCreateTeamMemberRoleMutation').mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamMemberRoleMutation').mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as never);
    jest.spyOn(teamRbacHooks, 'useDeleteTeamMemberRoleMutation').mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as never);

    const masterTree = renderLoop(() =>
      TeamMemberRoleMasterScreen({ onBack: jest.fn(), onOpenRolePermissions: jest.fn() })
    );
    const masterEls = collectElements(masterTree);
    expect(masterEls.some((e) => e.props.testID === 'team-role-perm-9')).toBe(false);

    resetHooks();
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const permTree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 9 }));
    expect(collectText(permTree)).toContain(en.masters.teamPermissions.inactiveOrMissingRoleNotice);
  });

  it('8. ADMIN cannot update the SUPER_ADMIN-only permission matrix', () => {
    useSessionStore.setState({
      roleAssignments: [
        {
          roleId: '2',
          roleCode: 'ADMIN',
          roleName: 'Admin',
          scopeType: 'organisation',
          scopeId: '1',
          capabilities: [],
        },
      ],
    });
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    const tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    const els = collectElements(tree);
    expect(collectText(tree)).toContain(en.masters.teamPermissions.readOnlyNotice);
    const row = els.find((e) => e.type === TeamRolePermissionRow);
    expect(row!.props.readOnly).toBe(true);
    expect(els.some((e) => e.props.testID === 'team-perm-save')).toBe(false);
  });

  it('9. Dirty draft followed by catalogue failure preserves draft and disables Save', async () => {
    const mutateAsync = jest.fn();
    let subScreensState: Record<string, unknown> = {
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    };
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockImplementation(
      () => subScreensState as never
    );
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);

    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    let els = collectElements(tree);
    const qaRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);

    // Catalogue refetch fails while draft is dirty
    subScreensState = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Catalogue offline'),
      refetch: jest.fn(),
    };
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);

    const qaAfterErr = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    expect((qaAfterErr!.props.draft as { canVerify: boolean }).canVerify).toBe(true);
    const saveBtn = els.find((e) => e.props.testID === 'team-perm-save');
    expect(saveBtn!.props.disabled).toBe(true);
    await (saveBtn!.props.onPress as () => Promise<void>)();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('10. Supported actions removed after editing blocks saving newly unsupported grant', async () => {
    const mutateAsync = jest.fn();
    let currentSubScreens = sampleSubScreens;
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockImplementation(
      () => ({ data: currentSubScreens, isLoading: false, isError: false, error: null, refetch: jest.fn() }) as never
    );
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);

    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    let els = collectElements(tree);
    const qaRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));

    // Server removes 'Verify' from QA_GATE supportedActions before save
    currentSubScreens = [
      sampleSubScreens[0],
      { ...sampleSubScreens[1], supportedActions: ['View'] },
    ];
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);
    const saveBtn = els.find((e) => e.props.testID === 'team-perm-save');
    await (saveBtn!.props.onPress as () => Promise<void>)();
    expect(mutateAsync).not.toHaveBeenCalled();

    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    const errEl = collectElements(tree).find((e) => e.type === FormError);
    expect(errEl?.props.error).toContain('QA_GATE');
  });

  it('11. Existing unsupported grants can be removed safely', async () => {
    const mutateAsync = jest.fn().mockResolvedValue(sampleMatrix[0]);
    const matrixWithUnsupported = [
      {
        ...sampleMatrix[0],
        permissions: [
          { ...sampleMatrix[0].permissions[0], canDelete: true },
          sampleMatrix[0].permissions[1],
        ],
      },
    ];
    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: matrixWithUnsupported,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync,
      isPending: false,
    } as never);

    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    let els = collectElements(tree);
    const taskRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'TASK_BOARD');
    (taskRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('TASK_BOARD', 'canDelete', false);
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    els = collectElements(tree);

    const saveBtn = els.find((e) => e.props.testID === 'team-perm-save');
    await (saveBtn!.props.onPress as () => Promise<void>)();
    expect(mutateAsync).toHaveBeenCalledWith({
      roleId: 1,
      dto: {
        roleId: 1,
        permissions: [expect.objectContaining({ subScreenCode: 'TASK_BOARD', canDelete: false })],
      },
    });
  });

  it('12. Android hardware Back respects unsaved changes', () => {
    const { BackHandler } = require('react-native');
    let hardwareHandler: (() => boolean) | undefined;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_ev: unknown, cb: unknown) => {
      hardwareHandler = cb as () => boolean;
      return { remove: jest.fn() };
    });

    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    expect(hardwareHandler!()).toBe(false);

    const els = collectElements(tree);
    const qaRow = els.find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
    (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));

    expect(hardwareHandler!()).toBe(true);
    tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: jest.fn(), initialRoleId: 1 }));
    const dialog = collectElements(tree).find((e) => e.type === ConfirmationDialog);
    expect(dialog!.props.visible).toBe(true);
  });

  it('13. Confirming discard via custom Back, hardware Back, or beforeRemove exits once without duplicate prompt, and cancel preserves draft', () => {
    const { BackHandler } = require('react-native');
    const { NavigationContext } = require('@react-navigation/native');
    let hardwareHandler: (() => boolean) | undefined;
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_ev: unknown, cb: unknown) => {
      hardwareHandler = cb as () => boolean;
      return { remove: jest.fn() };
    });

    let beforeRemoveHandler: ((e: { data: { action: unknown }; preventDefault: () => void }) => void) | undefined;
    const dispatchSpy = jest.fn();
    const mockNav = {
      addListener: jest.fn((event: string, cb: typeof beforeRemoveHandler) => {
        if (event === 'beforeRemove') beforeRemoveHandler = cb;
        return jest.fn();
      }),
      dispatch: dispatchSpy,
    };

    jest.spyOn(teamRbacHooks, 'useTeamPermissionMatrixQuery').mockReturnValue({
      data: sampleMatrix,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useTaskSubScreensQuery').mockReturnValue({
      data: sampleSubScreens,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as never);
    jest.spyOn(teamRbacHooks, 'useUpdateTeamRolePermissionsMutation').mockReturnValue({
      mutateAsync: jest.fn(),
      isPending: false,
    } as never);

    // Provide NavigationContext._currentValue for useContext(NavigationContext)
    NavigationContext._currentValue = mockNav;
    try {
      // A) Gesture beforeRemove when dirty -> Cancel preserves draft & prevents navigation
      const onBackA = jest.fn();
      let tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackA, initialRoleId: 1 }));
      let qaRow = collectElements(tree).find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
      (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackA, initialRoleId: 1 }));

      const preventDefaultA = jest.fn();
      beforeRemoveHandler!({ data: { action: { type: 'POP' } }, preventDefault: preventDefaultA });
      expect(preventDefaultA).toHaveBeenCalledTimes(1);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackA, initialRoleId: 1 }));
      let dialog = collectElements(tree).find((e) => e.type === ConfirmationDialog);
      expect(dialog!.props.visible).toBe(true);

      // Cancel discard -> draft preserved, no navigation
      (dialog!.props.onCancel as () => void)();
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackA, initialRoleId: 1 }));
      qaRow = collectElements(tree).find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
      expect((qaRow!.props.draft as { canVerify: boolean }).canVerify).toBe(true);
      expect(dispatchSpy).not.toHaveBeenCalled();
      expect(onBackA).not.toHaveBeenCalled();

      // B) Gesture beforeRemove -> Confirm dispatches once and does not call onBack
      const preventDefaultB = jest.fn();
      beforeRemoveHandler!({ data: { action: { type: 'POP_GESTURE' } }, preventDefault: preventDefaultB });
      expect(preventDefaultB).toHaveBeenCalledTimes(1);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackA, initialRoleId: 1 }));
      dialog = collectElements(tree).find((e) => e.type === ConfirmationDialog);
      (dialog!.props.onConfirm as () => void)();
      expect(dispatchSpy).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).toHaveBeenCalledWith({ type: 'POP_GESTURE' });
      expect(onBackA).not.toHaveBeenCalled();

      // Subsequent beforeRemove triggered by dispatch must NOT be prevented
      const preventDefaultAfterDispatch = jest.fn();
      beforeRemoveHandler!({ data: { action: { type: 'POP_GESTURE' } }, preventDefault: preventDefaultAfterDispatch });
      expect(preventDefaultAfterDispatch).not.toHaveBeenCalled();

      // C) Custom Back when dirty -> Confirm calls onBack once and beforeRemove from goBack() is NOT prevented
      resetHooks();
      dispatchSpy.mockClear();
      const onBackC = jest.fn(() => {
        const preventDefaultGoBack = jest.fn();
        beforeRemoveHandler!({ data: { action: { type: 'GO_BACK' } }, preventDefault: preventDefaultGoBack });
        expect(preventDefaultGoBack).not.toHaveBeenCalled();
      });
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackC, initialRoleId: 1 }));
      qaRow = collectElements(tree).find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
      (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackC, initialRoleId: 1 }));
      const backBtn = collectElements(tree).find((e) => e.props.testID === 'team-perm-back');
      (backBtn!.props.onPress as () => void)();
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackC, initialRoleId: 1 }));
      dialog = collectElements(tree).find((e) => e.type === ConfirmationDialog);
      (dialog!.props.onConfirm as () => void)();
      expect(onBackC).toHaveBeenCalledTimes(1);
      expect(dispatchSpy).not.toHaveBeenCalled();

      // D) Hardware Back when dirty -> Confirm calls onBack once and beforeRemove is NOT prevented
      resetHooks();
      const onBackD = jest.fn(() => {
        const preventDefaultHw = jest.fn();
        beforeRemoveHandler!({ data: { action: { type: 'GO_BACK' } }, preventDefault: preventDefaultHw });
        expect(preventDefaultHw).not.toHaveBeenCalled();
      });
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackD, initialRoleId: 1 }));
      qaRow = collectElements(tree).find((e) => e.type === TeamRolePermissionRow && e.props.subScreenCode === 'QA_GATE');
      (qaRow!.props.onToggle as (c: string, k: string, v: boolean) => void)('QA_GATE', 'canVerify', true);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackD, initialRoleId: 1 }));
      expect(hardwareHandler!()).toBe(true);
      tree = renderLoop(() => TeamRolePermissionsScreen({ onBack: onBackD, initialRoleId: 1 }));
      dialog = collectElements(tree).find((e) => e.type === ConfirmationDialog);
      (dialog!.props.onConfirm as () => void)();
      expect(onBackD).toHaveBeenCalledTimes(1);
    } finally {
      NavigationContext._currentValue = undefined;
    }
  });
});
