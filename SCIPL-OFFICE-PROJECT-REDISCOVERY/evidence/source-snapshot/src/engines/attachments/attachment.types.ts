export type AttachmentScanStatus = 'PendingScan' | 'Ready' | 'Rejected';

export type AttachmentPreviewKind = 'image' | 'pdf' | 'document' | 'audio';

export interface AttachmentOwnershipScope {
  accountId: string;
  workspaceId: string;
}

export type AttachmentUploadState = 'local_only' | 'uploading' | 'uploaded' | 'failed';

export interface FileMetadata {
  id: string;
  localId: string;
  serverAttachmentId?: string;
  uploadState: AttachmentUploadState;
  name: string;
  sizeBytes: number;
  mimeType: string;
  extension: string;
  localUri?: string;
  remoteUrl?: string;
  sha256?: string;
  previewKind: AttachmentPreviewKind;
  isPreviewable: boolean;
  scanStatus: AttachmentScanStatus;
  ownership?: AttachmentOwnershipScope;
  uploadedAtUtc?: string;
}

export interface UploadSession {
  sessionId: string;
  file: FileMetadata;
  chunksTotal: number;
  chunksUploaded: number;
  progressPercentage: number;
  status: 'pending' | 'uploading' | 'completed' | 'failed';
  ownership?: AttachmentOwnershipScope;
  error?: string;
}

export interface AttachmentBinaryUploadPayload {
  localUri: string;
  localId: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  sha256?: string;
}

export interface IAttachmentUploadProvider {
  isSimulatedDevProvider?: boolean;
  uploadAttachment: (
    session: UploadSession,
    onProgress?: (progressPct: number) => void
  ) => Promise<{
    serverAttachmentId?: string;
    remoteUrl?: string;
    scanStatus: AttachmentScanStatus;
    uploadedAtUtc?: string;
  }>;
  pollScanStatus?: (attachmentId: string) => Promise<AttachmentScanStatus>;
}

export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'audio/m4a',
  'audio/mp4',
  'audio/aac',
] as const;

export const ALLOWED_EXTENSIONS: Record<string, readonly string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'application/pdf': ['pdf'],
  'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'audio/m4a': ['m4a'],
  'audio/mp4': ['m4a', 'mp4'],
  'audio/aac': ['aac'],
};

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
