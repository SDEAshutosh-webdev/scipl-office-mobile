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

    it('creates upload session and uploads chunks', async () => {
      const session = attachmentService.createUploadSession({
        name: 'site_inspection.pdf',
        sizeBytes: 2 * 1024 * 1024,
        mimeType: 'application/pdf',
      });

      expect(session.chunksTotal).toBe(2);
      expect(session.status).toBe('pending');

      const updated = await attachmentService.uploadChunk(session.sessionId, 0);
      expect(updated.chunksUploaded).toBe(1);
      expect(updated.progressPercentage).toBe(50);

      const completed = await attachmentService.uploadChunk(session.sessionId, 1);
      expect(completed.status).toBe('completed');
      expect(completed.file.scanStatus).toBe('Ready');
      expect(completed.file.remoteUrl).toBeDefined();
    });
  });

  describe('Voice Service', () => {
    it('handles recording state transitions', () => {
      const session = voiceService.startRecording();
      expect(session.state).toBe('recording');

      const paused = voiceService.pauseRecording();
      expect(paused.state).toBe('paused');

      const resumed = voiceService.resumeRecording();
      expect(resumed.state).toBe('recording');

      const stopped = voiceService.stopRecording();
      expect(stopped.state).toBe('stopped');
      expect(stopped.uri).toBeDefined();
    });

    it('coordinates audio playback state', () => {
      let currentPlaying = false;
      const unsubscribe = voiceService.subscribePlayback((state) => {
        currentPlaying = state.isPlaying;
      });

      voiceService.playAudio('track_101', 5000);
      expect(currentPlaying).toBe(true);

      voiceService.stopAudio();
      expect(currentPlaying).toBe(false);

      unsubscribe();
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
