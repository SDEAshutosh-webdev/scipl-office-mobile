export type VoiceRecorderState =
  | 'idle'
  | 'requesting_permission'
  | 'recording'
  | 'stopping'
  | 'recorded'
  | 'playing'
  | 'cancelled'
  | 'failed';

export interface VoiceRecordingSession {
  id: string;
  durationMs: number;
  uri?: string;
  mimeType?: string;
  sizeBytes?: number;
  meteringDb: number;
  state: VoiceRecorderState;
  error?: string;
}

export interface VoicePlaybackState {
  isPlaying: boolean;
  currentTrackId?: string;
  positionMs: number;
  durationMs: number;
}

export interface VoiceTranscriptionResult {
  text: string;
  language?: string;
  confidence?: number;
}

/**
 * Typed speech-to-text provider boundary kept strictly separate from native
 * recording/playback. No production transcription results are synthesized here.
 */
export interface IVoiceTranscriptionProvider {
  readonly providerName: string;
  transcribe(audio: {
    uri: string;
    mimeType: string;
    durationMs: number;
  }): Promise<VoiceTranscriptionResult>;
}
