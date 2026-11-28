export type VoiceRecorderState = 'idle' | 'recording' | 'paused' | 'stopped';

export interface VoiceRecordingSession {
  id: string;
  durationMs: number;
  uri?: string;
  meteringDb: number;
  state: VoiceRecorderState;
}

export interface VoicePlaybackState {
  isPlaying: boolean;
  currentTrackId?: string;
  positionMs: number;
  durationMs: number;
}
