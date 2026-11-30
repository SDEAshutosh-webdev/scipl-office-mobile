import { activateTestSession } from '../helpers/sessionTestHelper';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { IAttachmentUploadProvider } from '@/engines/attachments/attachment.types';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';
import { useSessionStore } from '@/engines/session/session.service';

describe('Phase 4 Checkpoint 2: Attachment Engine', () => {
  beforeEach(async () => {
    jest.restoreAllMocks();
    attachmentService.clear();
    await activateTestSession();
  });

  afterEach(() => {
    attachmentService.clear();
  });

  it('picks documents and captures photos natively with validation, cancellation, and filename sanitization', async () => {
    jest.spyOn(attachmentAdapter, 'pickDocument').mockResolvedValueOnce({
      cancelled: false,
      uri: 'file:///data/user/0/com.sciploffice/files/attachments/emp_att_1_ws_a/doc_1.pdf',
      name: '../../etc/evil\x00report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      magicHex: '255044462d312e34',
      sha256: 'abc123',
    });

    const picked = await attachmentService.pickDocumentForCurrentSession();
    expect(picked).not.toBeNull();
    expect(picked?.name).toBe('evil_report.pdf');
    expect(picked?.extension).toBe('pdf');
    expect(picked?.previewKind).toBe('pdf');
    expect(picked?.isPreviewable).toBe(true);
    expect(picked?.scanStatus).toBe('PendingScan');

    // Cancelled pick returns null without error
    jest.spyOn(attachmentAdapter, 'pickDocument').mockResolvedValueOnce({ cancelled: true });
    expect(await attachmentService.pickDocumentForCurrentSession()).toBeNull();

    // Camera capture checks hardware + permission and stores JPEG
    jest.spyOn(attachmentAdapter, 'isCameraAvailable').mockResolvedValueOnce(true);
    jest.spyOn(attachmentAdapter, 'requestCameraPermission').mockResolvedValueOnce('granted');
    jest.spyOn(attachmentAdapter, 'capturePhoto').mockResolvedValueOnce({
      cancelled: false,
      uri: 'file:///data/user/0/com.sciploffice/files/attachments/emp_att_1_ws_a/photo_1.jpg',
      name: 'photo_1.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 4096,
      magicHex: 'ffd8ffe000104a46',
      sha256: 'def456',
    });
    const photo = await attachmentService.capturePhotoForCurrentSession();
    expect(photo?.previewKind).toBe('image');
    expect(photo?.mimeType).toBe('image/jpeg');
  });

  it('rejects magic-byte mismatch, extension mismatch, and enforces active-draft file protection & retry', async () => {
    const delSpy = jest.spyOn(attachmentAdapter, 'deletePrivateFile').mockResolvedValue(undefined);

    // Magic-byte spoofing (EXE pretending to be PDF) is rejected and deleted
    jest.spyOn(attachmentAdapter, 'pickDocument').mockResolvedValueOnce({
      cancelled: false,
      uri: 'file:///data/user/0/com.sciploffice/files/attachments/spoof.pdf',
      name: 'spoof.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      magicHex: '4d5a9000', // MZ header
    });
    await expect(attachmentService.pickDocumentForCurrentSession()).rejects.toThrow(
      'PDF signature'
    );
    expect(delSpy).toHaveBeenCalledWith(
      'file:///data/user/0/com.sciploffice/files/attachments/spoof.pdf'
    );

    // Extension mismatch rejected
    expect(
      attachmentService.validateFile('malware.exe', 1024, 'application/pdf').valid
    ).toBe(false);

    // Active draft reference protects file from deletion when cache entry is removed
    jest.spyOn(attachmentAdapter, 'pickDocument').mockResolvedValueOnce({
      cancelled: false,
      uri: 'file:///data/user/0/com.sciploffice/files/attachments/draft_keep.pdf',
      name: 'draft_keep.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      magicHex: '25504446',
    });
    const doc = await attachmentService.pickDocumentForCurrentSession();
    expect(doc).not.toBeNull();
    attachmentService.markFileReferenced(doc!.localUri!, 'draft:d1');
    delSpy.mockClear();
    await attachmentService.removeAttachment(doc!.id);
    expect(delSpy).not.toHaveBeenCalled();

    // Unmarking draft reference allows deletion; failed deletion is retried on next cleanup
    attachmentService.unmarkFileReferenced(doc!.localUri!, 'draft:d1');
    delSpy.mockRejectedValueOnce(new Error('IO busy')).mockResolvedValueOnce(undefined);
    const s2 = attachmentService.createUploadSession({
      id: 'att_del_retry',
      name: 'retry.pdf',
      sizeBytes: 1024,
      mimeType: 'application/pdf',
      localUri: 'file:///data/user/0/com.sciploffice/files/attachments/retry.pdf',
    });
    attachmentService.unmarkFileReferenced(s2.file.localUri!, `upload:${s2.sessionId}`);
    const { offlineDbAdapter } = require('@/native/adapters/offlineDb.adapter');
    const { offlineService } = require('@/engines/offline/offline.service');
    offlineService.resetInitializationForTesting();
    offlineDbAdapter.setDriverForTesting({
      executeSql: async () => undefined,
      executeTransaction: async () => undefined,
      querySql: async (sql: string) =>
        sql.includes('schema_migrations') ? [{ version: 4 }] : [],
    });
    await expect(attachmentService.removeAttachment('att_del_retry')).rejects.toThrow('IO busy');

    const cleanupSpy = jest
      .spyOn(attachmentAdapter, 'cleanupAbandonedFiles')
      .mockResolvedValueOnce(undefined);
    await attachmentService.cleanupAbandonedFiles();
    expect(delSpy).toHaveBeenCalledWith(
      'file:///data/user/0/com.sciploffice/files/attachments/retry.pdf'
    );
    expect(cleanupSpy).toHaveBeenCalled();
    offlineDbAdapter.setDriverForTesting(null);
    offlineService.resetInitializationForTesting();
  });

  it('isolates attachments across workspace switch and uses typed upload provider without fake remote URLs', async () => {
    jest.spyOn(attachmentAdapter, 'pickDocument').mockResolvedValueOnce({
      cancelled: false,
      uri: 'file:///data/user/0/com.sciploffice/files/attachments/ws_a_doc.pdf',
      name: 'ws_a_doc.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      magicHex: '25504446',
    });
    const doc = await attachmentService.pickDocumentForCurrentSession();
    expect(attachmentService.getCachedAttachment(doc!.id)).toBeDefined();

    // Typed provider upload
    const session = attachmentService.createUploadSession({
      id: doc!.id,
      name: doc!.name,
      sizeBytes: doc!.sizeBytes,
      mimeType: doc!.mimeType,
      localUri: doc!.localUri,
    });
    const provider: IAttachmentUploadProvider = {
      uploadAttachment: jest.fn(async (_s, onProgress) => {
        onProgress?.(100);
        return {
          serverAttachmentId: 'srv_att_2',
          remoteUrl: 'https://api.example.test/files/1',
          scanStatus: 'Ready' as const,
        };
      }),
    };
    const done = await attachmentService.executeUploadWithProvider(session.sessionId, provider);
    expect(done.status).toBe('completed');
    expect(done.file.serverAttachmentId).toBe('srv_att_2');
    expect(done.file.remoteUrl).toBe('https://api.example.test/files/1');

    // App lock rejects cached attachment access
    await useSessionStore.getState().lockApp();
    expect(attachmentService.getCachedAttachment(doc!.id)).toBeUndefined();
    useSessionStore.setState({ isLocked: false });

    // Account switch clears attachment cache
    await activateTestSession(MOCK_PROFILES['acc-dm-01']);
    expect(attachmentService.getCachedAttachment(doc!.id)).toBeUndefined();
  });
});
