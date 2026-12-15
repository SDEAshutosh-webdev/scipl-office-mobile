import type { DockDestinationId } from '@/navigation/navigationRegistry';

export type HomeSectionKey =
  | 'dailySummary'
  | 'attendance'
  | 'needsAttention'
  | 'divisions'
  | 'peopleRail';

export const DEFAULT_HOME_SECTIONS: HomeSectionKey[] = [
  'dailySummary',
  'attendance',
  'needsAttention',
  'divisions',
  'peopleRail',
];

export const SECTION_LABELS: Record<HomeSectionKey, string> = {
  dailySummary: 'Daily Summary Cards',
  attendance: "Today's Attendance Overview",
  needsAttention: 'Needs Attention (Priority Tasks)',
  divisions: 'Divisions Catalogue',
  peopleRail: 'Key Personnel & Favourites',
};

export type DesktopSidebarMode = 'auto' | 'expanded' | 'collapsed';

export interface ScopedNavigationPreferences {
  autoCollapseDock: boolean;
  alwaysShowDock: boolean;
  preferredNavOrder: DockDestinationId[];
  desktopSidebarMode: DesktopSidebarMode;
}

export const DEFAULT_NAVIGATION_PREFERENCES: ScopedNavigationPreferences = {
  autoCollapseDock: true,
  alwaysShowDock: false,
  preferredNavOrder: [],
  desktopSidebarMode: 'auto',
};
