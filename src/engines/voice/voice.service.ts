import { AppState } from 'react-native';
import { audioAdapter } from '@/native/adapters/audio.adapter';
import { voiceAdapter } from '@/native/adapters/voice.adapter';
import { getMonotonicNowMs } from '@/engines/app-lock/appLock.service';
import {
  IVoiceTranscriptionProvider,
  VoicePlaybackState,
  VoiceRecordingSession,
  VoiceTranscriptionResult,
} from './voice.types';

type RecorderListener = (session: VoiceRecordingSession) => void;
type PlaybackListener = (state: VoicePlaybackState) => void;

class VoiceService {
  private currentSession: VoiceRecordingSession = {
    id: '',
    durationMs: 0,
    meteringDb: -60,
    state: 'idle',
  };

  private playbackState: VoicePlaybackState = {
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
  };

  private voiceGeneration = 0;
  private activePlaybackOperationId: string | null = null;
  private recordingStartedAtMs = 0;
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private recorderListeners: Set<RecorderListener> = new Set();
  private playbackListeners: Set<PlaybackListener> = new Set();
  private maxDurationMs = 120000; // 2 minutes max
  private lifecycleQueue: Promise<void> = Promise.resolve();
  private appStateSubscription: { remove: () => void } | null = null;
  private nativeEventCleanup: (() => void) | null = null;
  private abandonedCleaned = false;
  private pendingFailedDeletions: Set<string> = new Set();

  private async safeDeleteTempFile(uri: string): Promise<boolean> {
    try {
      await voiceAdapter.deleteTempFile(uri);
      this.pendingFailedDeletions.delete(uri);
      return true;
    } catch {
      this.pendingFailedDeletions.add(uri);
      return false;
    }
  }

  private async retryPendingDeletions(): Promise<void> {
    if (this.pendingFailedDeletions.size === 0) {
      return;
    }
    const targets = Array.from(this.pendingFailedDeletions);
    await Promise.allSettled(targets.map((uri) => this.safeDeleteTempFile(uri)));
  }

  constructor() {
    this.ensureLifecycleSubscriptions();
  }

  private enqueueLifecycle<T>(task: () => Promise<T>): Promise<T> {
    const next = this.lifecycleQueue.then(task, task);
    this.lifecycleQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private ensureLifecycleSubscriptions(): void {
    if (!this.appStateSubscription && typeof AppState?.addEventListener === 'function') {
      this.appStateSubscription = AppState.addEventListener('change', (nextState) => {
        // Do not cancel while the OS microphone permission dialog is open
        if (this.currentSession.state === 'requesting_permission') {
          return;
        }
        if (nextState !== 'active') {
          void this.cancelAndCleanupOnLifecycleBoundary();
        }
      });
    }
    if (!this.nativeEventCleanup && typeof voiceAdapter.subscribeEvents === 'function') {
      this.nativeEventCleanup = voiceAdapter.subscribeEvents({
        onInterrupted: (payload) => {
          void this.handleNativeInterruption(payload?.operationId, payload?.detail);
        },
        onPlaybackCompleted: (payload) => {
          const gen = this.voiceGeneration;
          const opId = payload?.operationId;
          void this.enqueueLifecycle(async () => {
            if (
              gen !== this.voiceGeneration ||
              this.currentSession.state !== 'playing' ||
              !opId ||
              opId !== this.activePlaybackOperationId
            ) {
              return;
            }
            this.activePlaybackOperationId = null;
            this.currentSession = {
              ...this.currentSession,
              state: 'recorded',
            };
            this.resetPlaybackState();
            this.notifyRecorder();
          });
        },
        onMaxDurationReached: (payload) => {
          const gen = this.voiceGeneration;
          const opId = payload?.operationId;
          if (
            gen === this.voiceGeneration &&
            this.currentSession.state === 'recording' &&
            opId &&
            opId === this.currentSession.id
          ) {
            void this.stopRecordingAsync();
          }
        },
      });
    }
  }

  private isSessionEligible(): { ok: boolean; reason?: string } {
    const { useSessionStore } = require('@/engines/session/session.service');
    const session = useSessionStore.getState();
    if (!session.isAuthenticated || !session.user) {
      return { ok: false, reason: 'Authenticated session required for voice operations.' };
    }
    if (session.isLocked) {
      return { ok: false, reason: 'Cannot record or play voice while app is locked.' };
    }
    if (AppState.currentState === 'background' || AppState.currentState === 'inactive') {
      return { ok: false, reason: 'Foreground session required for voice operations.' };
    }
    return { ok: true };
  }

  private getSessionOwnership(): { sessionGen: number; workspaceGen: number } {
    const { sessionService } = require('@/engines/session/session.service');
    return {
      sessionGen: sessionService.getSessionGeneration(),
      workspaceGen: sessionService.getPermissionGeneration(),
    };
  }

  private isSameOwnership(
    voiceGen: number,
    ownership: { sessionGen: number; workspaceGen: number }
  ): boolean {
    const current = this.getSessionOwnership();
    return (
      voiceGen === this.voiceGeneration &&
      current.sessionGen === ownership.sessionGen &&
      current.workspaceGen === ownership.workspaceGen
    );
  }

  public setMaxDurationMs(ms: number): void {
    this.maxDurationMs = Math.max(1000, ms);
  }

  public getMaxDurationMs(): number {
    return this.maxDurationMs;
  }

  public subscribeRecorder(listener: RecorderListener): () => void {
    this.recorderListeners.add(listener);
    listener(this.currentSession);
    return () => this.recorderListeners.delete(listener);
  }

  public subscribePlayback(listener: PlaybackListener): () => void {
    this.playbackListeners.add(listener);
    listener(this.playbackState);
    return () => this.playbackListeners.delete(listener);
  }

  private clearTimer(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private startDurationTimer(gen: number): void {
    this.clearTimer();
    this.recordingStartedAtMs = getMonotonicNowMs();
    this.timerInterval = setInterval(() => {
      if (gen !== this.voiceGeneration || this.currentSession.state !== 'recording') {
        this.clearTimer();
        return;
      }
      const nextDuration = Math.max(0, Math.round(getMonotonicNowMs() - this.recordingStartedAtMs));
      if (nextDuration >= this.maxDurationMs) {
        void this.stopRecordingAsync();
        return;
      }
      void voiceAdapter.getMeteringDb().then((db) => {
        if (gen !== this.voiceGeneration || this.currentSession.state !== 'recording') {
          return;
        }
        this.currentSession = {
          ...this.currentSession,
          durationMs: nextDuration,
          meteringDb: db,
        };
        this.notifyRecorder();
      });
    }, 200);
    if (typeof (this.timerInterval as unknown as { unref?: () => void }).unref === 'function') {
      (this.timerInterval as unknown as { unref: () => void }).unref();
    }
  }

  /**
   * Requests microphone permission, verifies eligibility & hardware, stops conflicting
   * audio, and starts genuine native recording. Serialised to prevent duplicate sessions.
   */
  public requestAndStartRecording(): Promise<VoiceRecordingSession> {
    if (
      this.currentSession.state === 'requesting_permission' ||
      this.currentSession.state === 'recording' ||
      this.currentSession.state === 'stopping'
    ) {
      return Promise.resolve(this.currentSession);
    }

    return this.enqueueLifecycle(async () => {
      if (
        this.currentSession.state === 'requesting_permission' ||
        this.currentSession.state === 'recording' ||
        this.currentSession.state === 'stopping'
      ) {
        return this.currentSession;
      }

      const eligible = this.isSessionEligible();
      if (!eligible.ok) {
        this.currentSession = {
          id: '',
          durationMs: 0,
          meteringDb: -60,
          state: 'failed',
          error: eligible.reason,
        };
        this.notifyRecorder();
        return this.currentSession;
      }

      const prevUri = this.currentSession.uri;
      const ownership = this.getSessionOwnership();
      const gen = ++this.voiceGeneration;
      const id = `rec_${Date.now()}_${gen}`;
      this.currentSession = {
        id,
        durationMs: 0,
        meteringDb: -60,
        state: 'requesting_permission',
      };
      this.notifyRecorder();

      try {
        await this.retryPendingDeletions();
        if (prevUri) {
          await this.safeDeleteTempFile(prevUri);
        }
        if (!this.abandonedCleaned) {
          try {
            await voiceAdapter.cleanupAbandonedTempFiles?.();
            this.abandonedCleaned = true;
          } catch {
            // Do not mark cleaned on failure; retry on next recording attempt
            this.abandonedCleaned = false;
          }
        }

        await audioAdapter.stopAll?.();
        await voiceAdapter.stopPlayback().catch(() => undefined);
        this.resetPlaybackState();

        const hasHardware = await voiceAdapter.isHardwareAvailable();
        if (!this.isSameOwnership(gen, ownership)) {
          return this.currentSession;
        }
        if (!hasHardware) {
          this.currentSession = {
            ...this.currentSession,
            state: 'failed',
            error: 'Microphone hardware is unavailable on this device.',
          };
          this.notifyRecorder();
          return this.currentSession;
        }

        const permission = await voiceAdapter.requestPermission();
        if (!this.isSameOwnership(gen, ownership)) {
          return this.currentSession;
        }
        if (permission !== 'granted') {
          const msg =
            permission === 'blocked'
              ? 'Microphone permission is permanently denied. Enable it in app settings.'
              : 'Microphone permission denied.';
          this.currentSession = {
            ...this.currentSession,
            state: 'failed',
            error: msg,
          };
          this.notifyRecorder();
          return this.currentSession;
        }

        // Re-verify foreground & unlocked eligibility after OS permission dialog closes
        const postPermEligible = this.isSessionEligible();
        if (!postPermEligible.ok) {
          this.currentSession = {
            id: '',
            durationMs: 0,
            meteringDb: -60,
            state: 'cancelled',
            error: postPermEligible.reason,
          };
          this.notifyRecorder();
          return this.currentSession;
        }

        const started = await voiceAdapter.startRecording({
          sessionId: id,
          maxDurationMs: this.maxDurationMs,
        });
        if (!this.isSameOwnership(gen, ownership)) {
          await voiceAdapter.cancelRecording().catch(() => undefined);
          await voiceAdapter.deleteTempFile(started.uri).catch(() => undefined);
          return this.currentSession;
        }

        this.currentSession = {
          id,
          durationMs: 0,
          meteringDb: -20,
          uri: started.uri,
          mimeType: started.mimeType,
          state: 'recording',
        };
        this.startDurationTimer(gen);
        this.notifyRecorder();
        return this.currentSession;
      } catch (err) {
        if (!this.isSameOwnership(gen, ownership)) {
          return this.currentSession;
        }
        this.clearTimer();
        this.currentSession = {
          ...this.currentSession,
          state: 'failed',
          meteringDb: -60,
          error: err instanceof Error ? err.message : 'Unable to start voice recording.',
        };
        this.notifyRecorder();
        return this.currentSession;
      }
    });
  }

  public stopRecordingAsync(): Promise<VoiceRecordingSession> {
    return this.enqueueLifecycle(async () => {
      if (this.currentSession.state !== 'recording') {
        return this.currentSession;
      }

      const ownership = this.getSessionOwnership();
      const gen = this.voiceGeneration;
      this.clearTimer();
      this.currentSession = {
        ...this.currentSession,
        state: 'stopping',
        meteringDb: -60,
      };
      this.notifyRecorder();

      try {
        const stopped = await voiceAdapter.stopRecording();
        if (!this.isSameOwnership(gen, ownership)) {
          await voiceAdapter.deleteTempFile(stopped.uri).catch(() => undefined);
          return this.currentSession;
        }

        if (!stopped.uri || stopped.durationMs <= 0 || stopped.sizeBytes <= 0 || !stopped.mimeType) {
          if (stopped.uri) {
            await voiceAdapter.deleteTempFile(stopped.uri).catch(() => undefined);
          }
          this.currentSession = {
            ...this.currentSession,
            uri: undefined,
            state: 'failed',
            meteringDb: -60,
            error: 'Recording produced invalid or empty audio metadata.',
          };
          this.notifyRecorder();
          return this.currentSession;
        }

        this.currentSession = {
          ...this.currentSession,
          uri: stopped.uri,
          durationMs: stopped.durationMs,
          sizeBytes: stopped.sizeBytes,
          mimeType: stopped.mimeType,
          meteringDb: -60,
          state: 'recorded',
        };
        this.notifyRecorder();
        return this.currentSession;
      } catch (err) {
        if (!this.isSameOwnership(gen, ownership)) {
          return this.currentSession;
        }
        this.currentSession = {
          ...this.currentSession,
          state: 'failed',
          meteringDb: -60,
          error: err instanceof Error ? err.message : 'Failed to stop voice recording.',
        };
        this.notifyRecorder();
        return this.currentSession;
      }
    });
  }

  public cancelRecordingAsync(): Promise<VoiceRecordingSession> {
    this.voiceGeneration++;
    this.clearTimer();
    return this.enqueueLifecycle(async () => {
      const prevUri = this.currentSession.uri;
      const errors: string[] = [];
      try {
        await voiceAdapter.stopPlayback();
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Failed to stop playback.');
      }
      try {
        await voiceAdapter.cancelRecording();
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Failed to cancel recording.');
      }
      if (prevUri) {
        try {
          await voiceAdapter.deleteTempFile(prevUri);
          this.pendingFailedDeletions.delete(prevUri);
        } catch (err) {
          this.pendingFailedDeletions.add(prevUri);
          errors.push(
            err instanceof Error ? err.message : 'Failed to clean up temporary recording.'
          );
        }
      }
      await this.retryPendingDeletions();
      const deleteError = errors.length > 0 ? errors.join(' ') : undefined;
      this.resetPlaybackState();
      this.currentSession = {
        id: '',
        durationMs: 0,
        meteringDb: -60,
        state: deleteError ? 'failed' : 'cancelled',
        ...(deleteError ? { error: deleteError } : {}),
      };
      this.notifyRecorder();
      return this.currentSession;
    });
  }

  public playRecordingAsync(uriOverride?: string): Promise<void> {
    return this.enqueueLifecycle(async () => {
      const eligible = this.isSessionEligible();
      if (!eligible.ok) {
        this.currentSession = {
          ...this.currentSession,
          state: 'failed',
          error: eligible.reason,
        };
        this.notifyRecorder();
        return;
      }

      const uri = uriOverride || this.currentSession.uri;
      if (!uri || this.currentSession.state === 'recording' || this.currentSession.state === 'stopping') {
        return;
      }

      const ownership = this.getSessionOwnership();
      const gen = this.voiceGeneration;
      const playOpId = `play_${Date.now()}_${gen}`;
      this.activePlaybackOperationId = playOpId;
      await audioAdapter.stopAll?.();
      const res = await voiceAdapter.startPlayback(uri, playOpId);
      if (!this.isSameOwnership(gen, ownership) || this.activePlaybackOperationId !== playOpId) {
        await voiceAdapter.stopPlayback().catch(() => undefined);
        return;
      }

      this.currentSession = {
        ...this.currentSession,
        state: 'playing',
      };
      this.playbackState = {
        isPlaying: true,
        currentTrackId: this.currentSession.id || uri,
        positionMs: 0,
        durationMs: res.durationMs || this.currentSession.durationMs,
      };
      this.notifyRecorder();
      this.notifyPlayback();
    });
  }

  public stopPlaybackAsync(): Promise<void> {
    return this.enqueueLifecycle(async () => {
      try {
        await voiceAdapter.stopPlayback();
      } catch {
        // Best-effort stop
      }
      if (this.currentSession.state === 'playing') {
        this.currentSession = {
          ...this.currentSession,
          state: 'recorded',
        };
        this.notifyRecorder();
      }
      this.resetPlaybackState();
    });
  }

  public cleanupTempFileAsync(): Promise<void> {
    return this.enqueueLifecycle(async () => {
      const uri = this.currentSession.uri;
      if (uri) {
        await voiceAdapter.deleteTempFile(uri);
      }
      this.resetPlaybackState();
      this.currentSession = {
        id: '',
        durationMs: 0,
        meteringDb: -60,
        state: 'idle',
      };
      this.notifyRecorder();
    });
  }

  /**
   * Separate typed transcription hook; requires an explicit provider and rejects
   * stale results if voice/session/workspace ownership changes during transcription.
   */
  public async transcribeWithProvider(
    provider: IVoiceTranscriptionProvider
  ): Promise<VoiceTranscriptionResult> {
    const { uri, mimeType, durationMs, state } = this.currentSession;
    if (!uri || state !== 'recorded') {
      throw new Error('No completed voice recording available for transcription.');
    }
    const gen = this.voiceGeneration;
    const ownership = this.getSessionOwnership();
    const result = await provider.transcribe({
      uri,
      mimeType: mimeType || 'audio/mp4',
      durationMs,
    });
    if (!this.isSameOwnership(gen, ownership)) {
      throw new Error('Voice session changed while transcription was in progress.');
    }
    return result;
  }

  private handleNativeInterruption(operationId?: string, detail?: string): Promise<void> {
    const gen = this.voiceGeneration;
    return this.enqueueLifecycle(async () => {
      if (gen !== this.voiceGeneration) {
        return;
      }
      if (
        !operationId ||
        (operationId !== this.currentSession.id &&
          operationId !== this.activePlaybackOperationId)
      ) {
        // Reject missing or stale interruption from an older operation ID
        return;
      }
      this.clearTimer();
      const prevUri = this.currentSession.uri;
      const wasRecording = this.currentSession.state === 'recording';
      this.voiceGeneration++;
      this.activePlaybackOperationId = null;
      this.resetPlaybackState();
      if (prevUri && wasRecording) {
        await voiceAdapter.deleteTempFile(prevUri).catch(() => undefined);
      }
      this.currentSession = {
        id: '',
        durationMs: 0,
        meteringDb: -60,
        state: 'failed',
        error: detail || 'Voice session interrupted by system audio.',
      };
      this.notifyRecorder();
    });
  }

  /**
   * Cancels active recording, stops playback, deletes temp files, and bumps
   * voiceGeneration on background, app lock, logout, or account/workspace change.
   */
  public cancelAndCleanupOnLifecycleBoundary(): Promise<void> {
    const prevUri = this.currentSession.uri;
    this.voiceGeneration++;
    this.clearTimer();
    this.resetPlaybackState();
    this.currentSession = {
      id: '',
      durationMs: 0,
      meteringDb: -60,
      state: 'idle',
    };
    this.notifyRecorder();

    return this.enqueueLifecycle(async () => {
      try {
        await voiceAdapter.stopPlayback();
        await voiceAdapter.cancelRecording();
        if (prevUri) {
          await voiceAdapter.deleteTempFile(prevUri);
        }
      } catch {
        // Best-effort lifecycle cleanup
      }
    });
  }

  public getRecorderState(): VoiceRecordingSession {
    return this.currentSession;
  }

  private resetPlaybackState(): void {
    this.playbackState = {
      isPlaying: false,
      currentTrackId: undefined,
      positionMs: 0,
      durationMs: 0,
    };
    this.notifyPlayback();
  }

  private notifyRecorder(): void {
    this.recorderListeners.forEach((l) => l(this.currentSession));
  }

  private notifyPlayback(): void {
    this.playbackListeners.forEach((l) => l(this.playbackState));
  }
}

export const voiceService = new VoiceService();
