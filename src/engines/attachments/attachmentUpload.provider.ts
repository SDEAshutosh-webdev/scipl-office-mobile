import { appConfig } from '@/core/config';
import { apiClient } from '@/core/api/client';
import { TaskAttachment } from '@/contracts/models';
import { IAttachmentUploadProvider, UploadSession } from './attachment.types';

/**
 * Production binary multipart file-transfer provider.
 * Sends the actual native file reference via FormData and requires a
 * server-issued attachment identifier before reporting completion.
 */
export class MultipartAttachmentUploadProvider implements IAttachmentUploadProvider {
  public readonly isSimulatedDevProvider = false;

  public async uploadAttachment(
    session: UploadSession,
    onProgress?: (progressPct: number) => void
  ) {
    if (!session.file.localUri) {
      throw new Error('Binary upload requires a valid local file reference (localUri).');
    }
    onProgress?.(15);
    const formData = new FormData();
    formData.append('file', {
      uri: session.file.localUri,
      name: session.file.name,
      type: session.file.mimeType,
    } as unknown as Blob);
    formData.append('localId', session.file.localId);
    formData.append('sizeBytes', String(session.file.sizeBytes));
    if (session.file.sha256) {
      formData.append('sha256', session.file.sha256);
    }

    const uploaded = await apiClient.post<TaskAttachment>('/attachments/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    if (!uploaded?.id || uploaded.id.startsWith('att_')) {
      throw new Error('Server did not return a verified attachment identifier.');
    }
    onProgress?.(100);
    return {
      serverAttachmentId: uploaded.id,
      remoteUrl: uploaded.downloadUrl,
      scanStatus: uploaded.scanStatus,
      uploadedAtUtc: uploaded.uploadedAtUtc,
    };
  }
}

/**
 * Development-only upload simulation provider routed through the mock transport.
 * Still requires a real local file reference (localUri) and returns a mock server ID.
 */
export class DevSimulatedAttachmentUploadProvider implements IAttachmentUploadProvider {
  public readonly isSimulatedDevProvider = true;

  public async uploadAttachment(
    session: UploadSession,
    onProgress?: (progressPct: number) => void
  ) {
    if (!__DEV__ || !appConfig.useMockApi) {
      throw new Error('Development upload simulation is prohibited outside mock dev mode.');
    }
    if (!session.file.localUri) {
      throw new Error('Attachment upload requires a local file reference (localUri).');
    }
    onProgress?.(40);
    const uploaded = await apiClient.post<TaskAttachment>('/attachments/upload', {
      localUri: session.file.localUri,
      localId: session.file.localId,
      name: session.file.name,
      sizeBytes: session.file.sizeBytes,
      mimeType: session.file.mimeType,
      sha256: session.file.sha256,
    });
    onProgress?.(100);
    return {
      serverAttachmentId: uploaded.id,
      remoteUrl: uploaded.downloadUrl,
      scanStatus: uploaded.scanStatus,
      uploadedAtUtc: uploaded.uploadedAtUtc,
    };
  }
}

export function createAttachmentUploadProvider(): IAttachmentUploadProvider {
  if (__DEV__ && appConfig.useMockApi) {
    return new DevSimulatedAttachmentUploadProvider();
  }
  return new MultipartAttachmentUploadProvider();
}
