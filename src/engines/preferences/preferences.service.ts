import { create } from 'zustand';
import { HomeSectionKey, DEFAULT_HOME_SECTIONS } from './preferences.types';

interface PreferencesState {
  homeSectionOrder: HomeSectionKey[];
  moveSectionUp: (index: number) => void;
  moveSectionDown: (index: number) => void;
  resetDefaultSections: () => void;
  setSectionOrder: (order: HomeSectionKey[]) => void;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  homeSectionOrder: [...DEFAULT_HOME_SECTIONS],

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
}));
