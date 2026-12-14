import { create } from 'zustand';

export interface DashboardFilterState {
  period: string;
  divisionId: string | null;
  teamId: string | null;
  projectId: string | null;
  setPeriod: (period: string) => void;
  setDivisionId: (divisionId: string | null) => void;
  setTeamId: (teamId: string | null) => void;
  setProjectId: (projectId: string | null) => void;
  resetFilters: () => void;
}

/**
 * Presentation-only dashboard filter store.
 * Changing filters here NEVER resets authentication, biometrics, Keychain,
 * sessionGeneration, or unrelated offline outbox operations.
 */
export const useDashboardFilterStore = create<DashboardFilterState>((set) => ({
  period: 'today',
  divisionId: null,
  teamId: null,
  projectId: null,
  setPeriod: (period) => set({ period }),
  setDivisionId: (divisionId) => set({ divisionId }),
  setTeamId: (teamId) => set({ teamId }),
  setProjectId: (projectId) => set({ projectId }),
  resetFilters: () =>
    set({
      period: 'today',
      divisionId: null,
      teamId: null,
      projectId: null,
    }),
}));
