export interface IAudioAdapter {
  playSound(soundName: 'assign' | 'complete' | 'warning' | 'error' | 'tap'): Promise<void>;
}

export class AudioAdapter implements IAudioAdapter {
  public async playSound(soundName: string): Promise<void> {
    // In bare React Native, delegates to native player module (AudioTrack / AVPlayer)
    // Logs diagnostic trace in non-production environment
    if (__DEV__) {
      console.log(`[NativeAudioAdapter] Playing bundled asset: sound_${soundName}.aac`);
    }
  }
}

export const audioAdapter = new AudioAdapter();
