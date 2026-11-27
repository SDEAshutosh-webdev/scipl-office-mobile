import { create } from 'zustand';
import { TaskActionCode } from '@/contracts/models';
import { apiClient } from '@/core/api/client';

export interface NotificationState {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  decrementUnread: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  executeAction: (id: string, actionCode: TaskActionCode) => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  unreadCount: 2,

  setUnreadCount: (count: number) => set({ unreadCount: Math.max(0, count) }),

  decrementUnread: () =>
    set((state) => ({ unreadCount: Math.max(0, state.unreadCount - 1) })),

  markAsRead: async (id: string) => {
    try {
      await apiClient.post(`/notifications/${id}/read`);
      get().decrementUnread();
    } catch {
      // Best-effort optimistic UI
    }
  },

  markAllAsRead: async () => {
    try {
      await apiClient.post('/notifications/read-all');
      set({ unreadCount: 0 });
    } catch {
      // Best effort
    }
  },

  executeAction: async (id: string, actionCode: TaskActionCode) => {
    await apiClient.post(`/notifications/${id}/action`, { actionCode });
    get().decrementUnread();
  },
}));
