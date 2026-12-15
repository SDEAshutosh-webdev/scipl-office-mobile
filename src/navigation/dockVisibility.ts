import { useCallback, useContext } from 'react';
import { Platform, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { create } from 'zustand';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';

export const DOCK_SCROLL_THRESHOLDS = {
  TOP_EXPAND_Y: 24,
  DOWN_COLLAPSE_DELTA: 36,
  UP_EXPAND_DELTA: 20,
  MIN_EVENT_DELTA: 2,
  TOGGLE_COOLDOWN_MS: 220,
  BOTTOM_BOUNCE_TOLERANCE: 4,
} as const;

interface ScrollTracker {
  lastOffsetY: number;
  accumulatedDelta: number;
  lastDirection: 'up' | 'down' | 'none';
  lastToggleAtMs: number;
}

const tracker: ScrollTracker = {
  lastOffsetY: 0,
  accumulatedDelta: 0,
  lastDirection: 'none',
  lastToggleAtMs: 0,
};

export interface DockVisibilityState {
  isCollapsed: boolean;
  activeOverlayCount: number;
  handleScrollOffset: (
    offsetY: number,
    contentHeight?: number,
    layoutHeight?: number,
    nowMs?: number
  ) => void;
  expandDock: () => void;
  collapseDock: () => void;
  incrementOverlay: () => void;
  decrementOverlay: () => void;
  resetScrollTracking: () => void;
}

export const useDockVisibilityStore = create<DockVisibilityState>((set, get) => ({
  isCollapsed: false,
  activeOverlayCount: 0,

  handleScrollOffset: (
    offsetY: number,
    contentHeight: number = 0,
    layoutHeight: number = 0,
    nowMs: number = Date.now()
  ) => {
    const prefs = usePreferencesStore.getState();
    if (prefs.alwaysShowDock || !prefs.autoCollapseDock || get().activeOverlayCount > 0) {
      tracker.lastOffsetY = Math.max(0, offsetY);
      tracker.accumulatedDelta = 0;
      if (get().isCollapsed) {
        set({ isCollapsed: false });
      }
      return;
    }

    const clampedY = Math.max(0, offsetY);

    // Always keep dock expanded at the top of the screen
    if (clampedY <= DOCK_SCROLL_THRESHOLDS.TOP_EXPAND_Y) {
      tracker.lastOffsetY = clampedY;
      tracker.accumulatedDelta = 0;
      tracker.lastDirection = 'none';
      if (get().isCollapsed) {
        tracker.lastToggleAtMs = nowMs;
        set({ isCollapsed: false });
      }
      return;
    }

    const delta = clampedY - tracker.lastOffsetY;
    tracker.lastOffsetY = clampedY;

    if (Math.abs(delta) < DOCK_SCROLL_THRESHOLDS.MIN_EVENT_DELTA) {
      return;
    }

    // Guard against rubber-band bounce at the bottom of a scrollable list
    const atBottomBounce =
      contentHeight > 0 &&
      layoutHeight > 0 &&
      clampedY + layoutHeight >= contentHeight - DOCK_SCROLL_THRESHOLDS.BOTTOM_BOUNCE_TOLERANCE;
    if (delta < 0 && atBottomBounce) {
      return;
    }

    const direction: 'up' | 'down' = delta > 0 ? 'down' : 'up';
    if (direction !== tracker.lastDirection) {
      tracker.accumulatedDelta = 0;
      tracker.lastDirection = direction;
    }

    tracker.accumulatedDelta += Math.abs(delta);

    if (nowMs - tracker.lastToggleAtMs < DOCK_SCROLL_THRESHOLDS.TOGGLE_COOLDOWN_MS) {
      return;
    }

    if (
      direction === 'down' &&
      !get().isCollapsed &&
      tracker.accumulatedDelta >= DOCK_SCROLL_THRESHOLDS.DOWN_COLLAPSE_DELTA
    ) {
      tracker.accumulatedDelta = 0;
      tracker.lastToggleAtMs = nowMs;
      set({ isCollapsed: true });
    } else if (
      direction === 'up' &&
      get().isCollapsed &&
      tracker.accumulatedDelta >= DOCK_SCROLL_THRESHOLDS.UP_EXPAND_DELTA
    ) {
      tracker.accumulatedDelta = 0;
      tracker.lastToggleAtMs = nowMs;
      set({ isCollapsed: false });
    }
  },

  expandDock: () => {
    tracker.accumulatedDelta = 0;
    tracker.lastDirection = 'none';
    tracker.lastToggleAtMs = Date.now();
    if (get().isCollapsed) {
      set({ isCollapsed: false });
    }
  },

  collapseDock: () => {
    const prefs = usePreferencesStore.getState();
    if (prefs.alwaysShowDock || !prefs.autoCollapseDock) return;
    tracker.accumulatedDelta = 0;
    tracker.lastDirection = 'none';
    tracker.lastToggleAtMs = Date.now();
    if (!get().isCollapsed) {
      set({ isCollapsed: true });
    }
  },

  incrementOverlay: () => {
    set((s) => ({ activeOverlayCount: s.activeOverlayCount + 1, isCollapsed: false }));
  },

  decrementOverlay: () => {
    set((s) => ({ activeOverlayCount: Math.max(0, s.activeOverlayCount - 1) }));
  },

  resetScrollTracking: () => {
    tracker.lastOffsetY = 0;
    tracker.accumulatedDelta = 0;
    tracker.lastDirection = 'none';
    tracker.lastToggleAtMs = 0;
    set({ isCollapsed: false });
  },
}));

/**
 * Reusable scroll handler for FlatList and ScrollView screens.
 * Never intercepts gestures or duplicates collapse logic across screens.
 */
export function useDockScrollHandler() {
  const handleScrollOffset = useDockVisibilityStore((s) => s.handleScrollOffset);
  const nav = useContext(NavigationContext);
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 900;

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (isDesktop) return;
      if (nav && typeof nav.isFocused === 'function' && !nav.isFocused()) {
        return;
      }
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      handleScrollOffset(
        contentOffset?.y ?? 0,
        contentSize?.height ?? 0,
        layoutMeasurement?.height ?? 0
      );
    },
    [handleScrollOffset, isDesktop, nav]
  );

  return {
    onScroll,
    scrollEventThrottle: 16 as const,
  };
}
