import { AppState } from 'react-native';
import { create } from 'zustand';
import { audioAdapter, FeedbackSoundName } from '@/native/adapters/audio.adapter';
import { hapticAdapter, FeedbackHapticType } from '@/native/adapters/haptic.adapter';
import { secureStorage } from '@/core/storage/secureStorage';
import { getMonotonicNowMs } from '@/engines/app-lock/appLock.service';

export type SemanticFeedbackEvent =
  | 'task.assigned'
  | 'task.assigned_bulk'
  | 'task.closed'
  | 'task.hold'
  | 'task.reopened'
  | 'comment.posted'
  | 'attachment.added'
  | 'warning'
  | 'validation.error'
  | 'error'
  | 'notification.received'
  | 'session.signedIn'
  | 'navigation.select';

export interface FeedbackToastState {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'success' | 'danger' | 'warning' | 'info';
  sensitivity?: 'public' | 'confidential';
}

export interface FeedbackMetadata {
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  dedupeKey?: string;
  sessionGeneration?: number;
  workspaceGeneration?: number;
  sensitivity?: 'public' | 'confidential';
}

interface FeedbackMapping {
  sound?: FeedbackSoundName;
  usesInteractionSound?: boolean;
  haptic?: FeedbackHapticType;
  toastTone?: 'success' | 'danger' | 'warning' | 'info';
  defaultMessage?: string;
  defaultActionLabel?: string;
}

const EVENT_MAPPINGS: Record<SemanticFeedbackEvent, FeedbackMapping> = {
  'task.assigned': {
    sound: 'assign',
    haptic: 'notificationSuccess',
    toastTone: 'success',
    defaultMessage: 'Task assigned successfully.',
    defaultActionLabel: 'View',
  },
  'task.assigned_bulk': {
    sound: 'assign',
    haptic: 'notificationSuccess',
    toastTone: 'success',
    defaultMessage: 'Bulk tasks assigned successfully.',
  },
  'task.closed': {
    sound: 'complete',
    haptic: 'notificationSuccess',
    toastTone: 'success',
    defaultMessage: 'Task closed and approved.',
  },
  'task.hold': {
    sound: 'warning',
    haptic: 'notificationWarning',
    toastTone: 'warning',
    defaultMessage: 'Task placed on hold.',
  },
  'task.reopened': {
    sound: 'assign',
    haptic: 'impactMedium',
    toastTone: 'info',
    defaultMessage: 'Task reopened.',
  },
  'comment.posted': {
    sound: 'tap',
    haptic: 'selection',
    toastTone: 'info',
    defaultMessage: 'Comment posted.',
  },
  'attachment.added': {
    sound: 'tap',
    haptic: 'impactLight',
    toastTone: 'info',
    defaultMessage: 'Attachment added.',
  },
  warning: {
    sound: 'warning',
    haptic: 'notificationWarning',
    toastTone: 'warning',
    defaultMessage: 'Please review this warning.',
  },
  'validation.error': {
    sound: 'error',
    haptic: 'notificationError',
    toastTone: 'danger',
    defaultMessage: 'Please correct the highlighted fields.',
  },
  error: {
    sound: 'error',
    haptic: 'notificationError',
    toastTone: 'danger',
    defaultMessage: 'Operation could not be completed.',
  },
  'notification.received': {
    sound: 'tap',
    haptic: 'impactLight',
    toastTone: 'info',
    defaultMessage: 'New operational notification received.',
  },
  'session.signedIn': {
    sound: 'assign',
    haptic: 'notificationSuccess',
    toastTone: 'success',
    defaultMessage: 'Signed in to SCIPL Office.',
  },
  'navigation.select': {
    sound: 'tap',
    usesInteractionSound: true,
    haptic: 'selection',
  },
};

const DEDUPE_WINDOW_MS = 400;
const MAX_SEEN_DEDUPE_KEYS = 200;
const TOAST_AUTO_DISMISS_MS = 4000;

let feedbackGeneration = 0;
let toastSequence = 0;
let preferenceGeneration = 0;
let preferenceWriteQueue: Promise<void> = Promise.resolve();
let lastEmittedSignature: string | null = null;
let lastEmittedAtMs = -Infinity;
const seenDedupeKeys = new Set<string>();
let toastDismissTimer: ReturnType<typeof setTimeout> | null = null;
let appStateSubscription: { remove: () => void } | null = null;

function clearToastTimer() {
  if (toastDismissTimer !== null) {
    clearTimeout(toastDismissTimer);
    toastDismissTimer = null;
  }
}

interface FeedbackState {
  soundEnabled: boolean;
  interactionSoundsEnabled: boolean;
  hapticEnabled: boolean;
  mascotEnabled: boolean;
  currentToast: FeedbackToastState | null;
  loadPreferences: () => Promise<void>;
  setSoundEnabled: (val: boolean) => void;
  setInteractionSoundsEnabled: (val: boolean) => void;
  setHapticEnabled: (val: boolean) => void;
  setMascotEnabled: (val: boolean) => void;
  emit: (event: SemanticFeedbackEvent, metadata?: FeedbackMetadata) => void;
  dismissToast: () => void;
  resetOnSessionChange: () => void;
}

function enqueuePreferenceWrite(state: FeedbackState) {
  const snapshot = {
    soundEnabled: state.soundEnabled,
    interactionSoundsEnabled: state.interactionSoundsEnabled,
    hapticEnabled: state.hapticEnabled,
    mascotEnabled: state.mascotEnabled,
  };
  preferenceWriteQueue = preferenceWriteQueue
    .then(() => secureStorage.saveFeedbackPreferences(snapshot))
    .catch(() => {
      // Best-effort preference persistence
    });
}

export const useFeedbackStore = create<FeedbackState>((set, get) => {
  if (!appStateSubscription && typeof AppState?.addEventListener === 'function') {
    appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        void audioAdapter.stopAll?.();
      }
    });
  }

  return {
    /** Master sound toggle: when false, ALL sounds (including interaction taps) are muted. */
    soundEnabled: true,
    /** Controls UI interaction tap sounds when master soundEnabled is true. */
    interactionSoundsEnabled: true,
    hapticEnabled: true,
    /** Controls Sathi mascot badge visibility without suppressing essential toast messages. */
    mascotEnabled: true,
    currentToast: null,

    loadPreferences: async () => {
      const loadGen = preferenceGeneration;
      try {
        const prefs = await secureStorage.getFeedbackPreferences();
        if (prefs && preferenceGeneration === loadGen) {
          set(prefs);
        }
      } catch {
        // Keep defaults on storage error
      }
    },

    setSoundEnabled: (val) => {
      preferenceGeneration++;
      set({ soundEnabled: val });
      if (!val) {
        void audioAdapter.stopAll?.();
      }
      enqueuePreferenceWrite(get());
    },
    setInteractionSoundsEnabled: (val) => {
      preferenceGeneration++;
      set({ interactionSoundsEnabled: val });
      enqueuePreferenceWrite(get());
    },
    setHapticEnabled: (val) => {
      preferenceGeneration++;
      set({ hapticEnabled: val });
      enqueuePreferenceWrite(get());
    },
    setMascotEnabled: (val) => {
      preferenceGeneration++;
      set({ mascotEnabled: val });
      enqueuePreferenceWrite(get());
    },

    emit: (event, metadata) => {
      // Prevent stale async feedback after logout, account switch, or A->B->A workspace transitions
      if (
        metadata?.sessionGeneration !== undefined ||
        metadata?.workspaceGeneration !== undefined
      ) {
        const { sessionService } = require('@/engines/session/session.service');
        if (
          metadata.sessionGeneration !== undefined &&
          sessionService.getSessionGeneration() !== metadata.sessionGeneration
        ) {
          return;
        }
        if (
          metadata.workspaceGeneration !== undefined &&
          sessionService.getPermissionGeneration() !== metadata.workspaceGeneration
        ) {
          return;
        }
      }

      const nowMs = getMonotonicNowMs();
      const dedupeKey = metadata?.dedupeKey;
      if (dedupeKey) {
        const scopedKey = `${feedbackGeneration}:${event}:${dedupeKey}`;
        if (seenDedupeKeys.has(scopedKey)) {
          return;
        }
        if (seenDedupeKeys.size >= MAX_SEEN_DEDUPE_KEYS) {
          seenDedupeKeys.clear();
        }
        seenDedupeKeys.add(scopedKey);
      }

      const signature = `${feedbackGeneration}:${event}:${metadata?.message || ''}`;
      if (signature === lastEmittedSignature && nowMs - lastEmittedAtMs < DEDUPE_WINDOW_MS) {
        return;
      }
      lastEmittedSignature = signature;
      lastEmittedAtMs = nowMs;

      const mapping = EVENT_MAPPINGS[event];
      if (!mapping) {
        return;
      }

      const { soundEnabled, interactionSoundsEnabled, hapticEnabled } = get();
      const isAppActive =
        AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
      const { voiceService } = require('@/engines/voice/voice.service');
      const voiceState = voiceService.getRecorderState().state;
      const isVoiceActive =
        voiceState === 'requesting_permission' ||
        voiceState === 'recording' ||
        voiceState === 'stopping' ||
        voiceState === 'playing';

      if (isAppActive && !isVoiceActive && mapping.sound) {
        // Master soundEnabled gates all sounds; interactionSoundsEnabled additionally gates tap sounds
        const shouldPlaySound = mapping.usesInteractionSound
          ? soundEnabled && interactionSoundsEnabled
          : soundEnabled;
        if (shouldPlaySound) {
          void audioAdapter.playSound(mapping.sound);
        }
      }

      if (isAppActive && mapping.haptic && hapticEnabled) {
        hapticAdapter.trigger(mapping.haptic);
      }

      // Essential toast messages (confirmations, warnings, errors) always display
      // even when Sathi mascot badge visibility (mascotEnabled) is disabled.
      // All feedback is confidential by default; only explicitly marked public
      // login/validation messages may appear outside protected application content.
      if (mapping.toastTone) {
        const toastSensitivity: 'public' | 'confidential' =
          metadata?.sensitivity === 'public' ? 'public' : 'confidential';

        const { useSessionStore } = require('@/engines/session/session.service');
        const sessionState = useSessionStore.getState();
        const isLockedOrBackground =
          !isAppActive || (sessionState.isAuthenticated && sessionState.isLocked);
        if (isLockedOrBackground && toastSensitivity !== 'public') {
          return;
        }

        clearToastTimer();
        const toastId = `toast_${++toastSequence}_${feedbackGeneration}`;
        set({
          currentToast: {
            id: toastId,
            message: metadata?.message || mapping.defaultMessage || '',
            actionLabel: metadata?.actionLabel ?? mapping.defaultActionLabel,
            onAction: isLockedOrBackground ? undefined : metadata?.onAction,
            tone: mapping.toastTone,
            sensitivity: toastSensitivity,
          },
        });
        toastDismissTimer = setTimeout(() => {
          if (get().currentToast?.id === toastId) {
            set({ currentToast: null });
          }
        }, TOAST_AUTO_DISMISS_MS);
        if (typeof (toastDismissTimer as unknown as { unref?: () => void }).unref === 'function') {
          (toastDismissTimer as unknown as { unref: () => void }).unref();
        }
      }
    },

    dismissToast: () => {
      clearToastTimer();
      set({ currentToast: null });
    },

    resetOnSessionChange: () => {
      feedbackGeneration++;
      lastEmittedSignature = null;
      lastEmittedAtMs = -Infinity;
      seenDedupeKeys.clear();
      clearToastTimer();
      set({ currentToast: null });
      void audioAdapter.stopAll?.();
    },
  };
});
