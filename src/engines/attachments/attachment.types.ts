export type AttachmentScanStatus = 'PendingScan' | 'Ready' | 'Rejected';

export interface FileMetadata {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  localUri?: string;
  remoteUrl?: string;
  scanStatus: AttachmentScanStatus;
  uploadedAtUtc?: string;
}

export interface UploadSession {
  sessionId: string;
  file: FileMetadata;
  chunksTotal: number;
  chunksUploaded: number;
  progressPercentage: number;
  status: 'pending' | 'uploading' | 'completed' | 'failed';
  error?: string;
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

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
