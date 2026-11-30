import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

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

interface NativeVoiceModuleSpec {
  hasMicrophoneHardware(): Promise<boolean>;
  requestPermission?(): Promise<VoicePermissionStatus>;
  startRecording(sessionId: string, maxDurationMs: number): Promise<VoiceRecordingStartResult>;
  stopRecording(): Promise<VoiceRecordingStopResult>;
  cancelRecording(): Promise<boolean>;
  getMeteringDb?(): Promise<number>;
  startPlayback(uri: string, operationId: string): Promise<{ durationMs: number }>;
  stopPlayback(): Promise<boolean>;
  deleteTempFile(uri: string): Promise<boolean>;
  cleanupAbandonedTempFiles?(): Promise<boolean>;
}

export class NativeVoiceAdapter implements IVoiceAdapter {
  private getNative(): NativeVoiceModuleSpec | undefined {
    return NativeModules?.NativeVoice as NativeVoiceModuleSpec | undefined;
  }

  public async isHardwareAvailable(): Promise<boolean> {
    const native = this.getNative();
    if (!native || typeof native.hasMicrophoneHardware !== 'function') {
      return false;
    }
    try {
      return Boolean(await native.hasMicrophoneHardware());
    } catch {
      return false;
    }
  }

  public async requestPermission(): Promise<VoicePermissionStatus> {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO
        );
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          return 'granted';
        }
        if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
          return 'blocked';
        }
        return 'denied';
      } catch {
        return 'unavailable';
      }
    }

    const native = this.getNative();
    if (native && typeof native.requestPermission === 'function') {
      try {
        return await native.requestPermission();
      } catch {
        return 'unavailable';
      }
    }
    return 'unavailable';
  }

  public async startRecording(options: {
    sessionId: string;
    maxDurationMs: number;
  }): Promise<VoiceRecordingStartResult> {
    const native = this.getNative();
    if (!native || typeof native.startRecording !== 'function') {
      throw new Error('Native voice recording module is unavailable.');
    }
    return native.startRecording(options.sessionId, options.maxDurationMs);
  }

  public async stopRecording(): Promise<VoiceRecordingStopResult> {
    const native = this.getNative();
    if (!native || typeof native.stopRecording !== 'function') {
      throw new Error('Native voice recording module is unavailable.');
    }
    return native.stopRecording();
  }

  public async cancelRecording(): Promise<void> {
    const native = this.getNative();
    if (native && typeof native.cancelRecording === 'function') {
      await native.cancelRecording();
    }
  }

  public async getMeteringDb(): Promise<number> {
    const native = this.getNative();
    if (!native || typeof native.getMeteringDb !== 'function') {
      return -60;
    }
    try {
      return await native.getMeteringDb();
    } catch {
      return -60;
    }
  }

  public async startPlayback(
    uri: string,
    operationId: string = `play_${Date.now()}`
  ): Promise<{ durationMs: number }> {
    const native = this.getNative();
    if (!native || typeof native.startPlayback !== 'function') {
      throw new Error('Native voice playback module is unavailable.');
    }
    return native.startPlayback(uri, operationId);
  }

  public async stopPlayback(): Promise<void> {
    const native = this.getNative();
    if (native && typeof native.stopPlayback === 'function') {
      await native.stopPlayback();
    }
  }

  public async deleteTempFile(uri: string): Promise<void> {
    const native = this.getNative();
    if (native && typeof native.deleteTempFile === 'function') {
      await native.deleteTempFile(uri);
    }
  }

  public async cleanupAbandonedTempFiles(): Promise<void> {
    const native = this.getNative();
    if (native && typeof native.cleanupAbandonedTempFiles === 'function') {
      await native.cleanupAbandonedTempFiles();
    }
  }

  public subscribeEvents(handlers: {
    onInterrupted?: (payload?: { operationId?: string; detail?: string }) => void;
    onPlaybackCompleted?: (payload?: { operationId?: string }) => void;
    onMaxDurationReached?: (payload?: { operationId?: string; detail?: string }) => void;
  }): () => void {
    const native = this.getNative();
    if (!native) {
      return () => undefined;
    }
    const emitter = new NativeEventEmitter(native as never);
    const subs = [
      emitter.addListener('VoiceInterrupted', (payload?: { operationId?: string; detail?: string }) =>
        handlers.onInterrupted?.(payload)
      ),
      emitter.addListener('VoicePlaybackCompleted', (payload?: { operationId?: string }) =>
        handlers.onPlaybackCompleted?.(payload)
      ),
      emitter.addListener(
        'VoiceMaxDurationReached',
        (payload?: { operationId?: string; detail?: string }) =>
          handlers.onMaxDurationReached?.(payload)
      ),
    ];
    return () => subs.forEach((s) => s.remove());
  }
}

export const voiceAdapter = new NativeVoiceAdapter();
