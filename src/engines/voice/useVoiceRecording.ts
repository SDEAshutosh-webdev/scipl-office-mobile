import { useEffect, useState, useCallback } from 'react';
import { voiceService } from '@/engines/voice/voice.service';
import { VoicePlaybackState, VoiceRecordingSession } from '@/engines/voice/voice.types';

export function useVoiceRecording() {
  const [recorder, setRecorder] = useState<VoiceRecordingSession>(() =>
    voiceService.getRecorderState()
  );
  const [playback, setPlayback] = useState<VoicePlaybackState>({
    isPlaying: false,
    positionMs: 0,
    durationMs: 0,
  });

  useEffect(() => {
    const unsubRec = voiceService.subscribeRecorder(setRecorder);
    const unsubPlay = voiceService.subscribePlayback(setPlayback);
    return () => {
      unsubRec();
      unsubPlay();
    };
  }, []);

  const toggleRecording = useCallback(async () => {
    if (recorder.state === 'recording') {
      return voiceService.stopRecordingAsync();
    }
    return voiceService.requestAndStartRecording();
  }, [recorder.state]);

  const playRecording = useCallback(() => voiceService.playRecordingAsync(), []);
  const stopPlayback = useCallback(() => voiceService.stopPlaybackAsync(), []);
  const cancelRecording = useCallback(() => voiceService.cancelRecordingAsync(), []);
  const cleanupRecording = useCallback(() => voiceService.cleanupTempFileAsync(), []);

  return {
    recorder,
    playback,
    toggleRecording,
    playRecording,
    stopPlayback,
    cancelRecording,
    cleanupRecording,
  };
}
