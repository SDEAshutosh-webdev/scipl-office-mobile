import {
  FileMetadata,
  UploadSession,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  AttachmentScanStatus,
} from './attachment.types';

class AttachmentService {
  private cache: Map<string, FileMetadata> = new Map();
  private uploadSessions: Map<string, UploadSession> = new Map();

  public validateFile(_name: string, sizeBytes: number, mimeType: string): { valid: boolean; reason?: string } {
    if (sizeBytes > MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        reason: `File size exceeds 25MB limit (${(sizeBytes / (1024 * 1024)).toFixed(1)}MB)`,
      };
    }

    const isAllowed = ALLOWED_MIME_TYPES.some(
      (type) => type.toLowerCase() === mimeType.toLowerCase()
    );

    if (!isAllowed) {
      return {
        valid: false,
        reason: `MIME type "${mimeType}" is not permitted for upload`,
      };
    }

    return { valid: true };
  }

  public createUploadSession(file: {
    id?: string;
    name: string;
    sizeBytes: number;
    mimeType: string;
    localUri?: string;
  }): UploadSession {
    const validation = this.validateFile(file.name, file.sizeBytes, file.mimeType);
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    const id = file.id || `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const metadata: FileMetadata = {
      id,
      name: file.name,
      sizeBytes: file.sizeBytes,
      mimeType: file.mimeType,
      localUri: file.localUri,
      scanStatus: 'PendingScan',
    };

    const chunkSize = 1024 * 1024; // 1MB chunking
    const chunksTotal = Math.max(1, Math.ceil(file.sizeBytes / chunkSize));

    const session: UploadSession = {
      sessionId: `sess_${id}`,
      file: metadata,
      chunksTotal,
      chunksUploaded: 0,
      progressPercentage: 0,
      status: 'pending',
    };

    this.uploadSessions.set(session.sessionId, session);
    this.cache.set(id, metadata);

    return session;
  }

  public async uploadChunk(sessionId: string, chunkIndex: number): Promise<UploadSession> {
    const session = this.uploadSessions.get(sessionId);
    if (!session) {
      throw new Error(`Upload session "${sessionId}" not found`);
    }

    session.status = 'uploading';
    session.chunksUploaded = Math.min(session.chunksTotal, chunkIndex + 1);
    session.progressPercentage = Math.round((session.chunksUploaded / session.chunksTotal) * 100);

    if (session.chunksUploaded >= session.chunksTotal) {
      session.status = 'completed';
      session.file.uploadedAtUtc = new Date().toISOString();
      session.file.scanStatus = 'Ready';
      session.file.remoteUrl = `https://storage.scipl.in/attachments/${session.file.id}`;
      this.cache.set(session.file.id, session.file);
    }

    return { ...session };
  }

  public async pollScanStatus(attachmentId: string): Promise<AttachmentScanStatus> {
    const cached = this.cache.get(attachmentId);
    if (!cached) {
      return 'PendingScan';
    }
    // Simulation: already Ready once uploaded
    return cached.scanStatus;
  }

  public getCachedAttachment(id: string): FileMetadata | undefined {
    return this.cache.get(id);
  }

  public getUploadSession(sessionId: string): UploadSession | undefined {
    return this.uploadSessions.get(sessionId);
  }

  public clear(): void {
    this.cache.clear();
    this.uploadSessions.clear();
  }
}

export const attachmentService = new AttachmentService();
