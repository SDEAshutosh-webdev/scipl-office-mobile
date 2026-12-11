export type VoicePermissionStatus = 'granted' | 'denied' | 'blocked' | 'unavailable';

export interface VoiceRecordingStartResult {
  uri: string;
  mimeType: string;
}

export interface VoiceRecordingStopResult {
  uri: string;
  durationMs: number;
  sizeBytes: number;
  mimeType: string;
}

export interface IVoiceAdapter {
  requestPermission(): Promise<VoicePermissionStatus>;
  isHardwareAvailable(): Promise<boolean>;
  startRecording(options: { sessionId: string; maxDurationMs: number }): Promise<VoiceRecordingStartResult>;
  stopRecording(): Promise<VoiceRecordingStopResult>;
  cancelRecording(): Promise<void>;
  getMeteringDb(): Promise<number>;
  startPlayback(uri: string, operationId?: string): Promise<{ durationMs: number }>;
  stopPlayback(): Promise<void>;
  deleteTempFile(uri: string): Promise<void>;
  cleanupAbandonedTempFiles?(): Promise<void>;
  subscribeEvents?(handlers: {
    onInterrupted?: (payload?: { operationId?: string; detail?: string }) => void;
    onPlaybackCompleted?: (payload?: { operationId?: string }) => void;
    onMaxDurationReached?: (payload?: { operationId?: string; detail?: string }) => void;
  }): () => void;
}

/**
 * Web voice adapter (fail-closed; native audio recording/playback unavailable on web).
 */
export class WebVoiceAdapter implements IVoiceAdapter {
  public async requestPermission(): Promise<VoicePermissionStatus> {
    return 'unavailable';
  }

  public async isHardwareAvailable(): Promise<boolean> {
    return false;
  }

  public async startRecording(): Promise<VoiceRecordingStartResult> {
    throw new Error('Voice recording is not supported on web.');
  }

  public async stopRecording(): Promise<VoiceRecordingStopResult> {
    throw new Error('Voice recording is not supported on web.');
  }

  public async cancelRecording(): Promise<void> {
    // No-op on web
  }

  public async getMeteringDb(): Promise<number> {
    return -160;
  }

  public async startPlayback(): Promise<{ durationMs: number }> {
    throw new Error('Voice playback is not supported on web.');
  }

  public async stopPlayback(): Promise<void> {
    // No-op on web
  }

  public async deleteTempFile(): Promise<void> {
    // No-op on web
  }

  public async cleanupAbandonedTempFiles(): Promise<void> {
    // No-op on web
  }

  public subscribeEvents(): () => void {
    return () => undefined;
  }
}

export const voiceAdapter = new WebVoiceAdapter();
