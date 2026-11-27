import { create } from 'zustand';
import { audioAdapter } from '@/native/adapters/audio.adapter';
import { hapticAdapter } from '@/native/adapters/haptic.adapter';

export type SemanticFeedbackEvent =
  | 'task.assigned'
  | 'task.closed'
  | 'task.hold'
  | 'task.reopened'
  | 'comment.posted'
  | 'attachment.added'
  | 'validation.error'
  | 'session.signedIn'
  | 'navigation.select';

export interface FeedbackToastState {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'success' | 'danger' | 'warning' | 'info';
}

interface FeedbackState {
  soundEnabled: boolean;
  interactionSoundsEnabled: boolean;
  hapticEnabled: boolean;
  currentToast: FeedbackToastState | null;
  setSoundEnabled: (val: boolean) => void;
  setInteractionSoundsEnabled: (val: boolean) => void;
  setHapticEnabled: (val: boolean) => void;
  emit: (event: SemanticFeedbackEvent, metadata?: { message?: string; actionLabel?: string; onAction?: () => void }) => void;
  dismissToast: () => void;
}

export const useFeedbackStore = create<FeedbackState>((set, get) => ({
  soundEnabled: true,
  interactionSoundsEnabled: true,
  hapticEnabled: true,
  currentToast: null,

  setSoundEnabled: (val) => set({ soundEnabled: val }),
  setInteractionSoundsEnabled: (val) => set({ interactionSoundsEnabled: val }),
  setHapticEnabled: (val) => set({ hapticEnabled: val }),

  emit: (event, metadata) => {
    const { soundEnabled, interactionSoundsEnabled, hapticEnabled } = get();

    switch (event) {
      case 'task.assigned':
        if (soundEnabled) audioAdapter.playSound('assign');
        if (hapticEnabled) hapticAdapter.trigger('notificationSuccess');
        set({
          currentToast: {
            id: `toast_${Date.now()}`,
            message: metadata?.message || 'Task assigned successfully.',
            actionLabel: metadata?.actionLabel || 'View',
            onAction: metadata?.onAction,
            tone: 'success',
          },
        });
        break;

      case 'task.closed':
        if (soundEnabled) audioAdapter.playSound('complete');
        if (hapticEnabled) hapticAdapter.trigger('notificationSuccess');
        set({
          currentToast: {
            id: `toast_${Date.now()}`,
            message: metadata?.message || 'Task closed and approved.',
            actionLabel: metadata?.actionLabel,
            onAction: metadata?.onAction,
            tone: 'success',
          },
        });
        break;

      case 'task.hold':
        if (soundEnabled) audioAdapter.playSound('warning');
        if (hapticEnabled) hapticAdapter.trigger('notificationWarning');
        set({
          currentToast: {
            id: `toast_${Date.now()}`,
            message: metadata?.message || 'Task placed on hold.',
            tone: 'warning',
          },
        });
        break;

      case 'validation.error':
        if (soundEnabled) audioAdapter.playSound('error');
        if (hapticEnabled) hapticAdapter.trigger('notificationError');
        set({
          currentToast: {
            id: `toast_${Date.now()}`,
            message: metadata?.message || 'Please correct the highlighted fields.',
            tone: 'danger',
          },
        });
        break;

      case 'navigation.select':
        if (interactionSoundsEnabled) audioAdapter.playSound('tap');
        if (hapticEnabled) hapticAdapter.trigger('selection');
        break;
    }
  },

  dismissToast: () => set({ currentToast: null }),
}));
