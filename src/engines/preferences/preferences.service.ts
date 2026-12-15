import { Platform } from 'react-native';
import { create } from 'zustand';
import type { DockDestinationId } from '@/navigation/navigationRegistry';
import {
  DEFAULT_HOME_SECTIONS,
  DEFAULT_NAVIGATION_PREFERENCES,
  DesktopSidebarMode,
  HomeSectionKey,
  ScopedNavigationPreferences,
} from './preferences.types';

const STORAGE_PREFIX = 'scipl.nav.prefs.';

function makeScopeKey(accountId?: string | null, organisationId?: string | null): string {
  const acc = accountId?.trim();
  const org = organisationId?.trim();
  if (!acc || !org) return 'anonymous';
  return `${acc}::${org}`;
}

function readPersistedNavPrefs(scopeKey: string): ScopedNavigationPreferences | null {
  if (scopeKey === 'anonymous' || Platform.OS !== 'web') return null;
  try {
    const raw = globalThis?.localStorage?.getItem(`${STORAGE_PREFIX}${scopeKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ScopedNavigationPreferences>;
    return {
      autoCollapseDock:
        typeof parsed.autoCollapseDock === 'boolean'
          ? parsed.autoCollapseDock
          : DEFAULT_NAVIGATION_PREFERENCES.autoCollapseDock,
      alwaysShowDock:
        typeof parsed.alwaysShowDock === 'boolean'
          ? parsed.alwaysShowDock
          : DEFAULT_NAVIGATION_PREFERENCES.alwaysShowDock,
      preferredNavOrder: Array.isArray(parsed.preferredNavOrder)
        ? (parsed.preferredNavOrder.filter((x) => typeof x === 'string') as DockDestinationId[])
        : [],
      desktopSidebarMode:
        parsed.desktopSidebarMode === 'expanded' ||
        parsed.desktopSidebarMode === 'collapsed' ||
        parsed.desktopSidebarMode === 'auto'
          ? parsed.desktopSidebarMode
          : 'auto',
    };
  } catch {
    return null;
  }
}

function writePersistedNavPrefs(scopeKey: string, prefs: ScopedNavigationPreferences): void {
  if (scopeKey === 'anonymous' || Platform.OS !== 'web') return;
  try {
    globalThis?.localStorage?.setItem(`${STORAGE_PREFIX}${scopeKey}`, JSON.stringify(prefs));
  } catch {
    // Ignore web storage quota/privacy mode failures
  }
}

const memoryScopedPrefs = new Map<string, ScopedNavigationPreferences>();

interface PreferencesState {
  activeScopeKey: string;
  homeSectionOrder: HomeSectionKey[];
  autoCollapseDock: boolean;
  alwaysShowDock: boolean;
  preferredNavOrder: DockDestinationId[];
  desktopSidebarMode: DesktopSidebarMode;
  moveSectionUp: (index: number) => void;
  moveSectionDown: (index: number) => void;
  resetDefaultSections: () => void;
  setSectionOrder: (order: HomeSectionKey[]) => void;
  syncScope: (accountId?: string | null, organisationId?: string | null) => void;
  setAutoCollapseDock: (enabled: boolean) => void;
  setAlwaysShowDock: (alwaysShow: boolean) => void;
  setPreferredNavOrder: (order: DockDestinationId[]) => void;
  movePreferredNavItem: (id: DockDestinationId, direction: 'up' | 'down', currentIds: DockDestinationId[]) => void;
  resetNavigationPreferences: () => void;
  setDesktopSidebarMode: (mode: DesktopSidebarMode) => void;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => {
  const persistCurrent = (next: Partial<ScopedNavigationPreferences>) => {
    const state = get();
    const merged: ScopedNavigationPreferences = {
      autoCollapseDock: next.autoCollapseDock ?? state.autoCollapseDock,
      alwaysShowDock: next.alwaysShowDock ?? state.alwaysShowDock,
      preferredNavOrder: next.preferredNavOrder ?? state.preferredNavOrder,
      desktopSidebarMode: next.desktopSidebarMode ?? state.desktopSidebarMode,
    };
    if (state.activeScopeKey !== 'anonymous') {
      memoryScopedPrefs.set(state.activeScopeKey, merged);
      writePersistedNavPrefs(state.activeScopeKey, merged);
    }
    set(merged);
  };

  return {
    activeScopeKey: 'anonymous',
    homeSectionOrder: [...DEFAULT_HOME_SECTIONS],
    ...DEFAULT_NAVIGATION_PREFERENCES,

    moveSectionUp: (index: number) => {
      if (index <= 0) return;
      const list = [...get().homeSectionOrder];
      const temp = list[index - 1];
      list[index - 1] = list[index];
      list[index] = temp;
      set({ homeSectionOrder: list });
    },

    moveSectionDown: (index: number) => {
      const list = [...get().homeSectionOrder];
      if (index >= list.length - 1) return;
      const temp = list[index + 1];
      list[index + 1] = list[index];
      list[index] = temp;
      set({ homeSectionOrder: list });
    },

    resetDefaultSections: () => {
      set({ homeSectionOrder: [...DEFAULT_HOME_SECTIONS] });
    },

    setSectionOrder: (order: HomeSectionKey[]) => {
      set({ homeSectionOrder: order });
    },

    syncScope: (accountId, organisationId) => {
      const scopeKey = makeScopeKey(accountId, organisationId);
      if (scopeKey === 'anonymous') {
        set({
          activeScopeKey: 'anonymous',
          ...DEFAULT_NAVIGATION_PREFERENCES,
        });
        return;
      }
      const existing =
        memoryScopedPrefs.get(scopeKey) ??
        readPersistedNavPrefs(scopeKey) ?? {
          ...DEFAULT_NAVIGATION_PREFERENCES,
        };
      memoryScopedPrefs.set(scopeKey, existing);
      set({
        activeScopeKey: scopeKey,
        ...existing,
      });
    },

    setAutoCollapseDock: (enabled: boolean) => {
      persistCurrent({
        autoCollapseDock: enabled,
        alwaysShowDock: enabled ? get().alwaysShowDock : true,
      });
    },

    setAlwaysShowDock: (alwaysShow: boolean) => {
      persistCurrent({
        alwaysShowDock: alwaysShow,
        autoCollapseDock: alwaysShow ? false : true,
      });
    },

    setPreferredNavOrder: (order: DockDestinationId[]) => {
      persistCurrent({ preferredNavOrder: [...order] });
    },

    movePreferredNavItem: (id, direction, currentIds) => {
      const base =
        get().preferredNavOrder.length > 0
          ? currentIds.filter((x) => get().preferredNavOrder.includes(x)).concat(
              currentIds.filter((x) => !get().preferredNavOrder.includes(x))
            )
          : [...currentIds];
      const idx = base.indexOf(id);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= base.length) return;
      const next = [...base];
      const temp = next[swapIdx];
      next[swapIdx] = next[idx];
      next[idx] = temp;
      persistCurrent({ preferredNavOrder: next });
    },

    resetNavigationPreferences: () => {
      persistCurrent({ ...DEFAULT_NAVIGATION_PREFERENCES });
    },

    setDesktopSidebarMode: (mode: DesktopSidebarMode) => {
      persistCurrent({ desktopSidebarMode: mode });
    },
  };
});
