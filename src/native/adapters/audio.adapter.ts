import { NativeModules } from 'react-native';

export type FeedbackSoundName = 'assign' | 'complete' | 'warning' | 'error' | 'tap';

export interface IAudioAdapter {
  playSound(soundName: FeedbackSoundName): Promise<void>;
  stopAll?(): Promise<void>;
}

interface NativeFeedbackAudioSpec {
  playSound(soundName: string): Promise<string>;
  stopAll(): Promise<boolean>;
}

const VALID_SOUNDS = new Set<string>(['assign', 'complete', 'warning', 'error', 'tap']);

export class AudioAdapter implements IAudioAdapter {
  private inFlightSound: Promise<void> | null = null;
  private playbackGeneration = 0;

  public async playSound(soundName: string): Promise<void> {
    if (!VALID_SOUNDS.has(soundName)) {
      return;
    }

    const nativeAudio = NativeModules?.NativeFeedbackAudio as
      | NativeFeedbackAudioSpec
      | undefined;
    if (!nativeAudio || typeof nativeAudio.playSound !== 'function') {
      return;
    }

    const gen = ++this.playbackGeneration;
    const run = (async () => {
      try {
        if (gen !== this.playbackGeneration) {
          return;
        }
        await nativeAudio.playSound(soundName);
      } catch (err) {
        if (gen === this.playbackGeneration && __DEV__) {
          console.warn(
            `[NativeAudioAdapter] Playback skipped/failed for "${soundName}":`,
            err instanceof Error ? err.message : String(err)
          );
        }
      }
    })();

    this.inFlightSound = run;
    try {
      await run;
    } finally {
      if (this.inFlightSound === run) {
        this.inFlightSound = null;
      }
    }
  }

  public async stopAll(): Promise<void> {
    this.playbackGeneration++;
    const nativeAudio = NativeModules?.NativeFeedbackAudio as
      | NativeFeedbackAudioSpec
      | undefined;
    if (!nativeAudio || typeof nativeAudio.stopAll !== 'function') {
      return;
    }
    try {
      await nativeAudio.stopAll();
    } catch {
      // Best-effort stop on background/logout/workspace switch
    }
  }
}

export const audioAdapter = new AudioAdapter();
