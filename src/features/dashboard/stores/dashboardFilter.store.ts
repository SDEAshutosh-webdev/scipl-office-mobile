import { create } from 'zustand';

export interface DashboardFilterState {
  period: string;
  divisionId: string | null;
  departmentId: string | null;
  teamId: string | null;
  projectId: string | null;
  setPeriod: (period: string) => void;
  setDivisionId: (divisionId: string | null) => void;
  setDepartmentId: (departmentId: string | null) => void;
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
  departmentId: null,
  teamId: null,
  projectId: null,
  setPeriod: (period) => set({ period }),
  setDivisionId: (divisionId) =>
    set({
      divisionId,
      departmentId: null,
      teamId: null,
      projectId: null,
    }),
  setDepartmentId: (departmentId) =>
    set({
      departmentId,
      teamId: null,
      projectId: null,
    }),
  setTeamId: (teamId) => set({ teamId }),
  setProjectId: (projectId) => set({ projectId }),
  resetFilters: () =>
    set({
      period: 'today',
      divisionId: null,
      departmentId: null,
      teamId: null,
      projectId: null,
    }),
}));
