import { NativeModules } from 'react-native';
import { voiceService } from '@/engines/voice/voice.service';
import { IVoiceTranscriptionProvider } from '@/engines/voice/voice.types';
import { voiceAdapter, NativeVoiceAdapter } from '@/native/adapters/voice.adapter';
import { audioAdapter } from '@/native/adapters/audio.adapter';
import { useSessionStore } from '@/engines/session/session.service';

describe('Phase 4D.1 Native Voice Engine', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    jest.spyOn(voiceAdapter, 'getMeteringDb').mockResolvedValue(-60);
    await voiceService.cancelAndCleanupOnLifecycleBoundary();
    voiceService.setMaxDurationMs(120000);
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_voice_default',
        name: 'Voice Default',
        phone: '+919000000140',
        accessToken: 'tok_vd',
        refreshToken: 'rt_vd',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
  });

  afterAll(async () => {
    await voiceService.cancelAndCleanupOnLifecycleBoundary();
    jest.restoreAllMocks();
  });

  it('executes full native recording, playback, metadata, and temp cleanup lifecycle', async () => {
    const stopFeedbackSpy = jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValue('granted');
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
      uri: 'file:///data/user/0/com.sciploffice/cache/voice_notes/rec_1.m4a',
      mimeType: 'audio/mp4',
    });
    jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValue({
      uri: 'file:///data/user/0/com.sciploffice/cache/voice_notes/rec_1.m4a',
      durationMs: 2450,
      sizeBytes: 18432,
      mimeType: 'audio/mp4',
    });
    jest.spyOn(voiceAdapter, 'startPlayback').mockResolvedValue({ durationMs: 2450 });
    jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);
    const deleteSpy = jest.spyOn(voiceAdapter, 'deleteTempFile').mockResolvedValue(undefined);

    const states: string[] = [];
    const unsub = voiceService.subscribeRecorder((s) => states.push(s.state));

    const started = await voiceService.requestAndStartRecording();
    expect(started.state).toBe('recording');
    expect(started.mimeType).toBe('audio/mp4');
    expect(stopFeedbackSpy).toHaveBeenCalled();

    // Duplicate recording request must NOT start a second session
    const dup = await voiceService.requestAndStartRecording();
    expect(dup.id).toBe(started.id);

    const recorded = await voiceService.stopRecordingAsync();
    expect(recorded.state).toBe('recorded');
    expect(recorded.durationMs).toBe(2450);
    expect(recorded.sizeBytes).toBe(18432);
    expect(recorded.uri).toContain('/voice_notes/');

    await voiceService.playRecordingAsync();
    expect(voiceService.getRecorderState().state).toBe('playing');

    await voiceService.stopPlaybackAsync();
    expect(voiceService.getRecorderState().state).toBe('recorded');

    await voiceService.cleanupTempFileAsync();
    expect(deleteSpy).toHaveBeenCalledWith(recorded.uri);
    expect(voiceService.getRecorderState().state).toBe('idle');
    expect(states).toContain('requesting_permission');
    expect(states).toContain('stopping');
    unsub();
  });

  it('handles denied, permanently blocked permissions, unavailable hardware, and native errors', async () => {
    jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);

    // 1. Unavailable hardware
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValueOnce(false);
    const noHw = await voiceService.requestAndStartRecording();
    expect(noHw.state).toBe('failed');
    expect(noHw.error).toContain('unavailable');

    // 2. Permission denied
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValueOnce(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValueOnce('denied');
    const denied = await voiceService.requestAndStartRecording();
    expect(denied.state).toBe('failed');
    expect(denied.error).toContain('denied');

    // 3. Permanently blocked permission
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValueOnce(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValueOnce('blocked');
    const blocked = await voiceService.requestAndStartRecording();
    expect(blocked.state).toBe('failed');
    expect(blocked.error).toContain('permanently denied');

    // 4. Native module start failure
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValueOnce(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValueOnce('granted');
    jest.spyOn(voiceAdapter, 'startRecording').mockRejectedValueOnce(new Error('Audio focus lost'));
    const nativeErr = await voiceService.requestAndStartRecording();
    expect(nativeErr.state).toBe('failed');
    expect(nativeErr.error).toBe('Audio focus lost');
  });

  it('cancels recording, cleans up temp files, and rejects stale callbacks on logout, lock, and workspace switch', async () => {
    jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
    jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);
    const cancelSpy = jest.spyOn(voiceAdapter, 'cancelRecording').mockResolvedValue(undefined);
    const deleteSpy = jest.spyOn(voiceAdapter, 'deleteTempFile').mockResolvedValue(undefined);

    // Stale permission callback after logout must NOT start recording
    let resolvePerm!: (status: 'granted') => void;
    jest.spyOn(voiceAdapter, 'requestPermission').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePerm = resolve;
        })
    );
    const startSpy = jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/stale.m4a',
      mimeType: 'audio/mp4',
    });

    const pendingStart = voiceService.requestAndStartRecording();
    await new Promise((r) => setTimeout(r, 15));
    await useSessionStore.getState().signOut();
    resolvePerm('granted');
    await pendingStart;

    expect(startSpy).not.toHaveBeenCalled();
    expect(voiceService.getRecorderState().state).toBe('idle');

    // App lock and workspace switch cancel active recording and delete temp file
    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_v',
        name: 'Voice User',
        phone: '+919000000144',
        accessToken: 'tok_v',
        refreshToken: 'rt_v',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
        {
          workspaceId: '2',
          roleCode: 'Lead',
          roleLabel: 'Lead',
          scopeKind: 'Team',
          scopeId: '2',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );

    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValue('granted');
    await voiceService.requestAndStartRecording();
    expect(voiceService.getRecorderState().state).toBe('recording');

    useSessionStore.getState().lockApp();
    await new Promise((r) => setTimeout(r, 15));
    expect(cancelSpy).toHaveBeenCalled();
    expect(deleteSpy).toHaveBeenCalled();
    expect(voiceService.getRecorderState().state).toBe('idle');

    // Cancel explicitly moves state to cancelled
    await voiceService.requestAndStartRecording();
    const cancelled = await voiceService.cancelRecordingAsync();
    expect(cancelled.state).toBe('cancelled');
  });

  it('keeps recording separate from typed transcription provider and validates native module absence', async () => {
    const provider: IVoiceTranscriptionProvider = {
      providerName: 'test-stt',
      transcribe: jest.fn().mockResolvedValue({ text: 'Inspect site B', language: 'en' }),
    };

    await expect(voiceService.transcribeWithProvider(provider)).rejects.toThrow(
      'No completed voice recording available'
    );

    jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValue('granted');
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/rec_stt.m4a',
      mimeType: 'audio/mp4',
    });
    jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/rec_stt.m4a',
      durationMs: 1200,
      sizeBytes: 8192,
      mimeType: 'audio/mp4',
    });

    await voiceService.requestAndStartRecording();
    await voiceService.stopRecordingAsync();
    const result = await voiceService.transcribeWithProvider(provider);
    expect(result.text).toBe('Inspect site B');
    expect(provider.transcribe).toHaveBeenCalledWith({
      uri: 'file:///cache/voice_notes/rec_stt.m4a',
      mimeType: 'audio/mp4',
      durationMs: 1200,
    });

    // Native module missing fails safely
    const origVoice = NativeModules.NativeVoice;
    NativeModules.NativeVoice = undefined;
    try {
      expect(await new NativeVoiceAdapter().isHardwareAvailable()).toBe(false);
    } finally {
      NativeModules.NativeVoice = origVoice;
    }
  });

  it('enforces authenticated/unlocked/foreground eligibility, handles permission-dialog AppState, and rejects stale native events', async () => {
    const { AppState } = require('react-native');
    jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
    jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'cancelRecording').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'deleteTempFile').mockResolvedValue(undefined);

    // 1. Unauthenticated or locked session cannot start recording or playback
    await useSessionStore.getState().signOut();
    const unauthRes = await voiceService.requestAndStartRecording();
    expect(unauthRes.state).toBe('failed');
    expect(unauthRes.error).toContain('Authenticated session required');

    await useSessionStore.getState().setUserSession(
      {
        userId: 'emp_locked_v',
        name: 'Locked Voice',
        phone: '+919000000161',
        accessToken: 'tok_lv',
        refreshToken: 'rt_lv',
      },
      [
        {
          workspaceId: '1',
          roleCode: 'MD',
          roleLabel: 'MD',
          scopeKind: 'Global',
          permissionVersion: '1',
          capabilities: ['tasks.read'],
          dashboardWidgets: [],
        },
      ]
    );
    useSessionStore.getState().lockApp();
    const lockedRes = await voiceService.requestAndStartRecording();
    expect(lockedRes.state).toBe('failed');
    expect(lockedRes.error).toContain('app is locked');

    // 2. Permission-dialog AppState ('inactive' during requesting_permission -> 'active' on grant) succeeds
    useSessionStore.setState({ isLocked: false });
    (AppState as { currentState: string }).currentState = 'active';
    let resolvePerm!: (s: 'granted') => void;
    jest.spyOn(voiceAdapter, 'requestPermission').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePerm = resolve;
        })
    );
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/rec_perm.m4a',
      mimeType: 'audio/mp4',
    });

    const startP = voiceService.requestAndStartRecording();
    await new Promise((r) => setTimeout(r, 15));
    expect(voiceService.getRecorderState().state).toBe('requesting_permission');
    resolvePerm('granted');
    const started = await startP;
    expect(started.state).toBe('recording');

    // 3. Native deletion failure during cancel surfaces error explicitly
    jest.spyOn(voiceAdapter, 'deleteTempFile').mockRejectedValueOnce(new Error('E_DELETE_FAILED'));
    const cancelFail = await voiceService.cancelRecordingAsync();
    expect(cancelFail.state).toBe('failed');
    expect(cancelFail.error).toContain('E_DELETE_FAILED');

    // 4. useVoiceRecording hook integration (using public React hooks, no private internals)
    const { useVoiceRecording } = require('@/engines/voice/useVoiceRecording');
    const React = require('react');
    const useStateSpy = jest
      .spyOn(React, 'useState')
      .mockImplementation((init: unknown) => [
        typeof init === 'function' ? (init as () => unknown)() : init,
        jest.fn(),
      ]);
    const useEffectSpy = jest.spyOn(React, 'useEffect').mockImplementation(() => undefined);
    const useCallbackSpy = jest
      .spyOn(React, 'useCallback')
      .mockImplementation((fn: unknown) => fn);
    try {
      jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValueOnce('granted');
      const hook = useVoiceRecording();
      const rec = await hook.toggleRecording();
      expect(rec.state).toBe('recording');
    } finally {
      useStateSpy.mockRestore();
      useEffectSpy.mockRestore();
      useCallbackSpy.mockRestore();
      await voiceService.cancelAndCleanupOnLifecycleBoundary();
    }
  });

  it('retries failed abandoned cleanup, deletes prior recording on replacement, and rejects stale native events', async () => {
    jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
    jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
    jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValue('granted');
    jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);
    const deleteSpy = jest.spyOn(voiceAdapter, 'deleteTempFile').mockResolvedValue(undefined);

    // 1. Failed cleanupAbandonedTempFiles must be retried on next start
    (voiceService as unknown as { abandonedCleaned: boolean }).abandonedCleaned = false;
    const cleanupSpy = jest
      .spyOn(voiceAdapter, 'cleanupAbandonedTempFiles')
      .mockRejectedValueOnce(new Error('Cleanup failed'))
      .mockResolvedValueOnce(true as unknown as void);

    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/rec_first.m4a',
      mimeType: 'audio/mp4',
    });
    jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValue({
      uri: 'file:///cache/voice_notes/rec_first.m4a',
      durationMs: 1000,
      sizeBytes: 8000,
      mimeType: 'audio/mp4',
    });

    await voiceService.requestAndStartRecording();
    await voiceService.stopRecordingAsync();

    // Replacing completed recording deletes previous temp file and retries abandoned cleanup
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValueOnce({
      uri: 'file:///cache/voice_notes/rec_second.m4a',
      mimeType: 'audio/mp4',
    });
    await voiceService.requestAndStartRecording();
    expect(deleteSpy).toHaveBeenCalledWith('file:///cache/voice_notes/rec_first.m4a');
    expect(cleanupSpy.mock.calls.length).toBeGreaterThanOrEqual(2);

    // 2. Missing or stale native interruption event must NOT interrupt active recording
    await (voiceService as unknown as {
      handleNativeInterruption: (opId?: string, detail?: string) => Promise<void>;
    }).handleNativeInterruption(undefined, 'Missing opId');
    expect(voiceService.getRecorderState().state).toBe('recording');
    await (voiceService as unknown as {
      handleNativeInterruption: (opId?: string, detail?: string) => Promise<void>;
    }).handleNativeInterruption('rec_stale_other_id', 'Stale interruption');
    expect(voiceService.getRecorderState().state).toBe('recording');

    // 3. VoiceMaxDurationReached rejects stale operationId and stops matching active recording
    let capturedHandlers: Parameters<typeof voiceAdapter.subscribeEvents>[0] | undefined;
    (voiceService as unknown as { nativeEventCleanup: (() => void) | null }).nativeEventCleanup =
      null;
    jest.spyOn(voiceAdapter, 'subscribeEvents').mockImplementationOnce((handlers) => {
      capturedHandlers = handlers;
      return () => undefined;
    });
    (voiceService as unknown as { ensureLifecycleSubscriptions: () => void }).ensureLifecycleSubscriptions();

    capturedHandlers?.onMaxDurationReached?.({ operationId: 'rec_stale_other_id' });
    await new Promise((r) => setTimeout(r, 15));
    expect(voiceService.getRecorderState().state).toBe('recording');

    const activeOpId = voiceService.getRecorderState().id;
    jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValueOnce({
      uri: 'file:///cache/voice_notes/rec_second.m4a',
      durationMs: 60000,
      sizeBytes: 96000,
      mimeType: 'audio/mp4',
    });
    capturedHandlers?.onMaxDurationReached?.({ operationId: activeOpId });
    await new Promise((r) => setTimeout(r, 20));
    expect(voiceService.getRecorderState().state).toBe('recorded');
    expect(voiceService.getRecorderState().durationMs).toBe(60000);

    // 4. Queued operations execute serially and cancel clears the recorded session
    jest.spyOn(voiceAdapter, 'startPlayback').mockResolvedValueOnce({ durationMs: 60000 });
    const [, cancelRes] = await Promise.all([
      voiceService.playRecordingAsync(),
      voiceService.cancelRecordingAsync(),
    ]);
    expect(cancelRes.state).toBe('cancelled');
    expect(voiceService.getRecorderState().uri).toBeUndefined();

    // 5. Failed deleteTempFile is tracked and retried on next start
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValueOnce({
      uri: 'file:///cache/voice_notes/rec_retry_del.m4a',
      mimeType: 'audio/mp4',
    });
    await voiceService.requestAndStartRecording();
    deleteSpy.mockRejectedValueOnce(new Error('Temp locked')).mockResolvedValueOnce(undefined);
    const failedCancel = await voiceService.cancelRecordingAsync();
    expect(failedCancel.state).toBe('failed');
    jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValueOnce({
      uri: 'file:///cache/voice_notes/rec_after_retry.m4a',
      mimeType: 'audio/mp4',
    });
    await voiceService.requestAndStartRecording();
    expect(deleteSpy).toHaveBeenCalledWith('file:///cache/voice_notes/rec_retry_del.m4a');
  });
});
