import { attachmentService } from '@/engines/attachments/attachment.service';
import { voiceService } from '@/engines/voice/voice.service';
import { telemetryService } from '@/engines/telemetry/telemetry.service';
import { networkService } from '@/engines/network/network.service';

describe('Section 9 Dedicated Engines Tests', () => {
  describe('Attachment Service', () => {
    it('validates allowed MIME types and file size limit (<25MB)', () => {
      const validJpg = attachmentService.validateFile('site_photo.jpg', 5 * 1024 * 1024, 'image/jpeg');
      expect(validJpg.valid).toBe(true);

      const oversized = attachmentService.validateFile('huge_video.mp4', 30 * 1024 * 1024, 'image/jpeg');
      expect(oversized.valid).toBe(false);
      expect(oversized.reason).toContain('exceeds 25MB limit');

      const disallowedMime = attachmentService.validateFile('script.exe', 1024, 'application/x-msdownload');
      expect(disallowedMime.valid).toBe(false);
      expect(disallowedMime.reason).toContain('not permitted');
    });

    it('creates upload session and executes typed upload provider', async () => {
      const { useSessionStore } = require('@/engines/session/session.service');
      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_eng_1',
          name: 'Engine Tester',
          phone: '+919000000101',
          accessToken: 'tok_eng',
          refreshToken: 'rt_eng',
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

      const session = attachmentService.createUploadSession({
        name: 'site_inspection.pdf',
        sizeBytes: 2 * 1024 * 1024,
        mimeType: 'application/pdf',
      });

      expect(session.chunksTotal).toBe(2);
      expect(session.status).toBe('pending');
      expect(session.file.remoteUrl).toBeUndefined();
      expect(session.file.localId).toBe(session.file.id);
      expect(session.file.serverAttachmentId).toBeUndefined();
      expect(() => attachmentService.getSubmittableServerAttachmentIds([session.file])).toThrow(
        'has not been uploaded'
      );

      const completed = await attachmentService.executeUploadWithProvider(session.sessionId, {
        uploadAttachment: async (_s, onProgress) => {
          onProgress?.(50);
          onProgress?.(100);
          return {
            serverAttachmentId: 'srv_att_1',
            remoteUrl: 'https://api.example.test/attachments/1',
            scanStatus: 'Ready',
          };
        },
      });
      expect(completed.status).toBe('completed');
      expect(completed.progressPercentage).toBe(100);
      expect(completed.file.scanStatus).toBe('Ready');
      expect(completed.file.serverAttachmentId).toBe('srv_att_1');
      expect(attachmentService.getSubmittableServerAttachmentIds([completed.file])).toEqual([
        'srv_att_1',
      ]);
      expect(completed.file.remoteUrl).toBe('https://api.example.test/attachments/1');
    });
  });

  describe('Voice Service', () => {
    it('handles genuine async recording and playback state transitions', async () => {
      const { voiceAdapter } = require('@/native/adapters/voice.adapter');
      const { useSessionStore } = require('@/engines/session/session.service');
      const { audioAdapter } = require('@/native/adapters/audio.adapter');

      jest.spyOn(audioAdapter, 'stopAll').mockResolvedValue(undefined);
      jest.spyOn(voiceAdapter, 'isHardwareAvailable').mockResolvedValue(true);
      jest.spyOn(voiceAdapter, 'requestPermission').mockResolvedValue('granted');
      jest.spyOn(voiceAdapter, 'startRecording').mockResolvedValue({
        uri: 'file:///private/voice_notes/rec_eng.m4a',
        mimeType: 'audio/mp4',
      });
      jest.spyOn(voiceAdapter, 'stopRecording').mockResolvedValue({
        uri: 'file:///private/voice_notes/rec_eng.m4a',
        durationMs: 1500,
        sizeBytes: 12000,
        mimeType: 'audio/mp4',
      });
      jest.spyOn(voiceAdapter, 'startPlayback').mockResolvedValue({ durationMs: 1500 });
      jest.spyOn(voiceAdapter, 'stopPlayback').mockResolvedValue(undefined);

      await useSessionStore.getState().setUserSession(
        {
          userId: 'emp_eng',
          name: 'Engine User',
          phone: '+919000000150',
          accessToken: 'tok_eng',
          refreshToken: 'rt_eng',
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

      let currentPlaying = false;
      const unsubscribe = voiceService.subscribePlayback((state) => {
        currentPlaying = state.isPlaying;
      });

      const session = await voiceService.requestAndStartRecording();
      expect(session.state).toBe('recording');

      const recorded = await voiceService.stopRecordingAsync();
      expect(recorded.state).toBe('recorded');
      expect(recorded.uri).toBe('file:///private/voice_notes/rec_eng.m4a');

      await voiceService.playRecordingAsync();
      expect(currentPlaying).toBe(true);

      await voiceService.stopPlaybackAsync();
      expect(currentPlaying).toBe(false);

      unsubscribe();
      await voiceService.cancelAndCleanupOnLifecycleBoundary();
    });
  });

  describe('Telemetry Service', () => {
    it('scrubs PII including email, phone numbers, and bearer tokens', () => {
      const rawText = 'Contact user test.user@scipl.in or phone +91 9823011223 with Bearer eyJhbGciOiJIUzI1NiJ9.test.sig';
      const scrubbed = telemetryService.scrubPII(rawText);

      expect(scrubbed).not.toContain('test.user@scipl.in');
      expect(scrubbed).toContain('[MASKED_EMAIL]');
      expect(scrubbed).not.toContain('9823011223');
      expect(scrubbed).toContain('[MASKED_PHONE]');
      expect(scrubbed).not.toContain('eyJhbGciOiJIUzI1NiJ9');
      expect(scrubbed).toContain('[MASKED_TOKEN]');
    });

    it('records breadcrumbs, network metrics, and diagnostic events within buffer limits', () => {
      telemetryService.clear();

      telemetryService.recordBreadcrumb('navigation', 'Navigated to Home');
      expect(telemetryService.getRecentBreadcrumbs().length).toBe(1);

      telemetryService.recordNetworkMetric({
        endpoint: '/api/v1/tasks',
        method: 'GET',
        durationMs: 45,
        statusCode: 200,
        timestampUtc: new Date().toISOString(),
      });
      expect(telemetryService.getRecentMetrics().length).toBe(1);

      telemetryService.logEvent('task_created', 'info', { taskId: 'tsk_101' });
      expect(telemetryService.getRecentEvents().length).toBe(1);
    });
  });

  describe('Network Service', () => {
    it('notifies subscribers on network state transitions', () => {
      let isConnected = true;
      const unsubscribe = networkService.subscribe((state) => {
        isConnected = state.isConnected;
      });

      networkService.setConnectionState(false, false);
      expect(isConnected).toBe(false);

      networkService.setConnectionState(true, true);
      expect(isConnected).toBe(true);

      unsubscribe();
    });
  });
});
