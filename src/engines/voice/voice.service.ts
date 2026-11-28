import { VoiceRecordingSession, VoicePlaybackState } from './voice.types';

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

  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private recorderListeners: Set<RecorderListener> = new Set();
  private playbackListeners: Set<PlaybackListener> = new Set();
  private maxDurationMs = 120000; // 2 minutes max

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

  public startRecording(): VoiceRecordingSession {
    if (this.currentSession.state === 'recording') {
      return this.currentSession;
    }

    const id = `rec_${Date.now()}`;
    this.currentSession = {
      id,
      durationMs: 0,
      meteringDb: -20,
      state: 'recording',
    };

    this.timerInterval = setInterval(() => {
      if (this.currentSession.state === 'recording') {
        const nextDuration = this.currentSession.durationMs + 200;
        const randomDb = -15 - Math.random() * 25; // realistic speech level between -15 and -40 dB

        if (nextDuration >= this.maxDurationMs) {
          this.stopRecording();
          return;
        }

        this.currentSession = {
          ...this.currentSession,
          durationMs: nextDuration,
          meteringDb: randomDb,
        };
        this.notifyRecorder();
      }
    }, 200);

    this.notifyRecorder();
    return this.currentSession;
  }

  public pauseRecording(): VoiceRecordingSession {
    if (this.currentSession.state === 'recording') {
      this.currentSession = {
        ...this.currentSession,
        state: 'paused',
        meteringDb: -60,
      };
      this.notifyRecorder();
    }
    return this.currentSession;
  }

  public resumeRecording(): VoiceRecordingSession {
    if (this.currentSession.state === 'paused') {
      this.currentSession = {
        ...this.currentSession,
        state: 'recording',
      };
      this.notifyRecorder();
    }
    return this.currentSession;
  }

  public stopRecording(): VoiceRecordingSession {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }

    this.currentSession = {
      ...this.currentSession,
      state: 'stopped',
      meteringDb: -60,
      uri: `file:///data/user/0/com.scipl.office/cache/${this.currentSession.id}.m4a`,
    };

    this.notifyRecorder();
    return this.currentSession;
  }

  public playAudio(trackId: string, durationMs: number = 10000): void {
    this.playbackState = {
      isPlaying: true,
      currentTrackId: trackId,
      positionMs: 0,
      durationMs,
    };
    this.notifyPlayback();
  }

  public stopAudio(): void {
    this.playbackState = {
      isPlaying: false,
      currentTrackId: undefined,
      positionMs: 0,
      durationMs: 0,
    };
    this.notifyPlayback();
  }

  public getRecorderState(): VoiceRecordingSession {
    return this.currentSession;
  }

  private notifyRecorder(): void {
    this.recorderListeners.forEach((l) => l(this.currentSession));
  }

  private notifyPlayback(): void {
    this.playbackListeners.forEach((l) => l(this.playbackState));
  }
}

export const voiceService = new VoiceService();
