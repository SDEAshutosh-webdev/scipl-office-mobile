import {
  FileMetadata,
  UploadSession,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  AttachmentScanStatus,
  AttachmentOwnershipScope,
  AttachmentPreviewKind,
  IAttachmentUploadProvider,
} from './attachment.types';
import { attachmentAdapter } from '@/native/adapters/attachment.adapter';

interface AttachmentScopeWithGen extends AttachmentOwnershipScope {
  sessionGen: number;
  workspaceGen: number;
}

function getCurrentScope(): AttachmentScopeWithGen | null {
  const { useSessionStore, sessionService } = require('@/engines/session/session.service');
  const s = useSessionStore.getState();
  if (!s.isAuthenticated || !s.user || !s.organisationId || s.isLocked) {
    return null;
  }
  return {
    accountId: s.user.accountId,
    workspaceId: s.organisationId,
    sessionGen: sessionService.getSessionGeneration(),
    workspaceGen: sessionService.getPermissionGeneration(),
  };
}

function isSameScope(expected: AttachmentScopeWithGen): boolean {
  const current = getCurrentScope();
  return Boolean(
    current &&
      current.accountId === expected.accountId &&
      current.workspaceId === expected.workspaceId &&
      current.sessionGen === expected.sessionGen &&
      current.workspaceGen === expected.workspaceGen
  );
}

function getPreviewInfo(mimeType: string): { previewKind: AttachmentPreviewKind; isPreviewable: boolean } {
  const lower = mimeType.toLowerCase();
  if (lower.startsWith('image/')) return { previewKind: 'image', isPreviewable: true };
  if (lower === 'application/pdf') return { previewKind: 'pdf', isPreviewable: true };
  if (lower.startsWith('audio/')) return { previewKind: 'audio', isPreviewable: true };
  return { previewKind: 'document', isPreviewable: false };
}

class AttachmentService {
  private cache: Map<string, FileMetadata> = new Map();
  private uploadSessions: Map<string, UploadSession> = new Map();
  private activeReferences: Map<string, Set<string>> = new Map(); // uri -> Set<ownerRef>
  private pendingFailedDeletions: Set<string> = new Set();
  private deletedUris: Set<string> = new Set();
  private operationGeneration = 0;

  public sanitizeFilename(rawName: string): string {
    const base = rawName
      .split('/')
      .pop()!
      .split('\\')
      .pop()!
      .replace(/[\x00-\x1f\x7f]/g, '_')
      .replace(/\.\.+/g, '_')
      .replace(/[^a-zA-Z0-9._ -]/g, '_')
      .trim();
    return base.length > 0 ? base.slice(0, 120) : 'attachment';
  }

  public validateFile(
    name: string,
    sizeBytes: number,
    mimeType: string,
    magicHex?: string
  ): { valid: boolean; reason?: string; sanitizedName: string; extension: string } {
    const sanitizedName = this.sanitizeFilename(name);
    const ext = sanitizedName.includes('.')
      ? sanitizedName.split('.').pop()!.toLowerCase()
      : '';

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      return {
        valid: false,
        reason: 'File is empty or unreadable.',
        sanitizedName,
        extension: ext,
      };
    }

    if (sizeBytes > MAX_FILE_SIZE_BYTES) {
      return {
        valid: false,
        reason: `File size exceeds 25MB limit (${(sizeBytes / (1024 * 1024)).toFixed(1)}MB)`,
        sanitizedName,
        extension: ext,
      };
    }

    const normalizedMime = mimeType.toLowerCase();
    const isAllowedMime = ALLOWED_MIME_TYPES.some((type) => type.toLowerCase() === normalizedMime);
    if (!isAllowedMime) {
      return {
        valid: false,
        reason: `MIME type "${mimeType}" is not permitted for upload`,
        sanitizedName,
        extension: ext,
      };
    }

    const expectedExts = ALLOWED_EXTENSIONS[normalizedMime];
    if (expectedExts && ext && !expectedExts.includes(ext)) {
      return {
        valid: false,
        reason: `File extension ".${ext}" does not match MIME type "${mimeType}"`,
        sanitizedName,
        extension: ext,
      };
    }

    if (magicHex) {
      const hex = magicHex.toLowerCase();
      if (normalizedMime === 'application/pdf' && !hex.startsWith('25504446')) {
        return { valid: false, reason: 'File content does not match PDF signature.', sanitizedName, extension: ext };
      }
      if (normalizedMime === 'image/jpeg' && !hex.startsWith('ffd8ff')) {
        return { valid: false, reason: 'File content does not match JPEG signature.', sanitizedName, extension: ext };
      }
      if (normalizedMime === 'image/png' && !hex.startsWith('89504e47')) {
        return { valid: false, reason: 'File content does not match PNG signature.', sanitizedName, extension: ext };
      }
      if (normalizedMime === 'image/webp' && !hex.startsWith('52494646')) {
        return { valid: false, reason: 'File content does not match WebP signature.', sanitizedName, extension: ext };
      }
    }

    return { valid: true, sanitizedName, extension: ext };
  }

  public markFileReferenced(uri: string, ownerRef: string): void {
    const refs = this.activeReferences.get(uri) ?? new Set<string>();
    refs.add(ownerRef);
    this.activeReferences.set(uri, refs);
  }

  public unmarkFileReferenced(uri: string, ownerRef: string): void {
    const refs = this.activeReferences.get(uri);
    if (!refs) return;
    refs.delete(ownerRef);
    if (refs.size === 0) {
      this.activeReferences.delete(uri);
    }
  }

  public isFileReferenced(uri: string): boolean {
    const refs = this.activeReferences.get(uri);
    return Boolean(refs && refs.size > 0);
  }

  public getProtectedUris(): string[] {
    return Array.from(this.activeReferences.keys());
  }

  private fileLifecycleTail: Promise<void> = Promise.resolve();

  public withFileLifecycleLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.fileLifecycleTail.then(fn, fn);
    this.fileLifecycleTail = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  private async getDurableProtectedSet(): Promise<Set<string> | null> {
    try {
      const { offlineService } = require('@/engines/offline/offline.service');
      const durableUris: string[] = await offlineService.getAllDurableProtectedUris();
      return new Set<string>(durableUris);
    } catch {
      // Fail closed when durable SQLite storage is unavailable or query fails
      return null;
    }
  }

  public async safeDeleteFile(uri: string): Promise<boolean> {
    return this.withFileLifecycleLock(async () => {
      if (this.isFileReferenced(uri)) {
        return false;
      }
      const durableSet = await this.getDurableProtectedSet();
      if (!durableSet) {
        // Fail closed: cannot verify durable safety
        return false;
      }
      if (durableSet.has(uri) || this.isFileReferenced(uri)) {
        return false;
      }
      await attachmentAdapter.deletePrivateFile(uri);
      this.pendingFailedDeletions.delete(uri);
      this.deletedUris.add(uri);
      return true;
    });
  }

  /** Returns true if a file has already been deleted or is queued for deletion. */
  public isFileDeletedOrPendingDeletion(uri: string): boolean {
    return this.deletedUris.has(uri) || this.pendingFailedDeletions.has(uri);
  }

  /**
   * Verifies attachment existence across both in-memory deletion tracking and
   * native filesystem checks (surviving process restarts).
   */
  public async verifyAttachmentExists(uri: string): Promise<boolean> {
    if (this.isFileDeletedOrPendingDeletion(uri)) {
      return false;
    }
    const nativeExists = await attachmentAdapter.privateFileExists(uri);
    if (nativeExists === false) {
      this.deletedUris.add(uri);
      return false;
    }
    // Fail closed when native filesystem check is unavailable or returns null
    return nativeExists === true;
  }

  private async retryPendingDeletions(): Promise<void> {
    if (this.pendingFailedDeletions.size === 0) return;
    const targets = Array.from(this.pendingFailedDeletions);
    for (const uri of targets) {
      try {
        await this.safeDeleteFile(uri);
      } catch {
        // Keep in pendingFailedDeletions for next retry
      }
    }
  }

  public async pickDocumentForCurrentSession(): Promise<FileMetadata | null> {
    const scope = getCurrentScope();
    if (!scope) {
      throw new Error('Authenticated, unlocked session required to attach files.');
    }
    const gen = this.operationGeneration;
    await this.retryPendingDeletions();
    if (!isSameScope(scope) || gen !== this.operationGeneration) {
      throw new Error('Attachment operation cancelled due to session or workspace change.');
    }
    const sessionId = `doc_${Date.now()}_${gen}`;
    const ownerScopeKey = `${scope.accountId}_${scope.workspaceId}`;
    const picked = await attachmentAdapter.pickDocument(sessionId, ownerScopeKey, ALLOWED_MIME_TYPES);
    if (picked.cancelled) {
      return null;
    }
    if (gen !== this.operationGeneration || !isSameScope(scope)) {
      if (picked.uri) {
        await attachmentAdapter.deletePrivateFile(picked.uri).catch(() => {
          if (picked.uri) this.pendingFailedDeletions.add(picked.uri);
        });
      }
      throw new Error('Attachment operation cancelled due to session or workspace change.');
    }
    const validation = this.validateFile(
      picked.name || 'attachment',
      picked.sizeBytes || 0,
      picked.mimeType || 'application/octet-stream',
      picked.magicHex
    );
    if (!validation.valid) {
      if (picked.uri) {
        await attachmentAdapter.deletePrivateFile(picked.uri).catch(() => {
          if (picked.uri) this.pendingFailedDeletions.add(picked.uri);
        });
      }
      throw new Error(validation.reason || 'Invalid attachment.');
    }

    const preview = getPreviewInfo(picked.mimeType || 'application/octet-stream');
    const id = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const metadata: FileMetadata = {
      id,
      localId: id,
      uploadState: 'local_only',
      name: validation.sanitizedName,
      sizeBytes: picked.sizeBytes || 0,
      mimeType: picked.mimeType || 'application/octet-stream',
      extension: validation.extension,
      localUri: picked.uri,
      sha256: picked.sha256,
      previewKind: preview.previewKind,
      isPreviewable: preview.isPreviewable,
      scanStatus: 'PendingScan',
      ownership: { accountId: scope.accountId, workspaceId: scope.workspaceId },
    };
    this.cache.set(id, metadata);
    if (metadata.localUri) {
      this.markFileReferenced(metadata.localUri, `cache:${id}`);
    }
    return metadata;
  }

  public async capturePhotoForCurrentSession(): Promise<FileMetadata | null> {
    const scope = getCurrentScope();
    if (!scope) {
      throw new Error('Authenticated, unlocked session required to capture photos.');
    }
    const gen = this.operationGeneration;
    const hasCam = await attachmentAdapter.isCameraAvailable();
    if (!isSameScope(scope) || gen !== this.operationGeneration) {
      throw new Error('Camera capture cancelled due to session or workspace change.');
    }
    if (!hasCam) {
      throw new Error('Device camera hardware is unavailable.');
    }
    const perm = await attachmentAdapter.requestCameraPermission();
    if (!isSameScope(scope) || gen !== this.operationGeneration) {
      throw new Error('Camera capture cancelled due to session or workspace change.');
    }
    if (perm !== 'granted') {
      throw new Error(
        perm === 'blocked'
          ? 'Camera permission is permanently blocked. Enable it in device settings.'
          : 'Camera permission was denied.'
      );
    }

    await this.retryPendingDeletions();
    if (!isSameScope(scope) || gen !== this.operationGeneration) {
      throw new Error('Camera capture cancelled due to session or workspace change.');
    }
    const sessionId = `cam_${Date.now()}_${gen}`;
    const ownerScopeKey = `${scope.accountId}_${scope.workspaceId}`;
    const captured = await attachmentAdapter.capturePhoto(sessionId, ownerScopeKey);
    if (captured.cancelled) {
      return null;
    }
    if (gen !== this.operationGeneration || !isSameScope(scope)) {
      if (captured.uri) {
        await attachmentAdapter.deletePrivateFile(captured.uri).catch(() => {
          if (captured.uri) this.pendingFailedDeletions.add(captured.uri);
        });
      }
      throw new Error('Camera capture cancelled due to session or workspace change.');
    }

    const validation = this.validateFile(
      captured.name || 'photo.jpg',
      captured.sizeBytes || 0,
      captured.mimeType || 'image/jpeg',
      captured.magicHex
    );
    if (!validation.valid) {
      if (captured.uri) {
        await attachmentAdapter.deletePrivateFile(captured.uri).catch(() => {
          if (captured.uri) this.pendingFailedDeletions.add(captured.uri);
        });
      }
      throw new Error(validation.reason || 'Invalid captured photo.');
    }

    const id = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const metadata: FileMetadata = {
      id,
      localId: id,
      uploadState: 'local_only',
      name: validation.sanitizedName,
      sizeBytes: captured.sizeBytes || 0,
      mimeType: captured.mimeType || 'image/jpeg',
      extension: validation.extension || 'jpg',
      localUri: captured.uri,
      sha256: captured.sha256,
      previewKind: 'image',
      isPreviewable: true,
      scanStatus: 'PendingScan',
      ownership: { accountId: scope.accountId, workspaceId: scope.workspaceId },
    };
    this.cache.set(id, metadata);
    if (metadata.localUri) {
      this.markFileReferenced(metadata.localUri, `cache:${id}`);
    }
    return metadata;
  }

  public async removeAttachment(id: string): Promise<void> {
    const cached = this.cache.get(id);
    this.cache.delete(id);
    if (!cached?.localUri) return;
    this.unmarkFileReferenced(cached.localUri, `cache:${id}`);
    if (this.isFileReferenced(cached.localUri)) {
      // Do NOT delete files still referenced by active drafts or pending operations
      return;
    }
    try {
      await this.safeDeleteFile(cached.localUri);
    } catch (err) {
      this.pendingFailedDeletions.add(cached.localUri);
      throw err;
    }
  }

  public createUploadSession(file: {
    id?: string;
    name: string;
    sizeBytes: number;
    mimeType: string;
    localUri?: string;
    sha256?: string;
  }): UploadSession {
    const validation = this.validateFile(file.name, file.sizeBytes, file.mimeType);
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    const scope = getCurrentScope();
    const ownership = scope
      ? { accountId: scope.accountId, workspaceId: scope.workspaceId }
      : undefined;
    const id = file.id || `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const preview = getPreviewInfo(file.mimeType);
    const metadata: FileMetadata = {
      id,
      localId: id,
      uploadState: 'local_only',
      name: validation.sanitizedName,
      sizeBytes: file.sizeBytes,
      mimeType: file.mimeType,
      extension: validation.extension,
      localUri: file.localUri,
      sha256: file.sha256,
      previewKind: preview.previewKind,
      isPreviewable: preview.isPreviewable,
      scanStatus: 'PendingScan',
      ownership,
    };

    const chunkSize = 1024 * 1024;
    const chunksTotal = Math.max(1, Math.ceil(file.sizeBytes / chunkSize));

    const session: UploadSession = {
      sessionId: `sess_${id}`,
      file: metadata,
      chunksTotal,
      chunksUploaded: 0,
      progressPercentage: 0,
      status: 'pending',
      ownership,
    };

    this.uploadSessions.set(session.sessionId, session);
    this.cache.set(id, metadata);
    if (metadata.localUri) {
      this.markFileReferenced(metadata.localUri, `upload:${session.sessionId}`);
    }

    return session;
  }

  public async executeUploadWithProvider(
    sessionId: string,
    provider: IAttachmentUploadProvider
  ): Promise<UploadSession> {
    const session = this.uploadSessions.get(sessionId);
    if (!session) {
      throw new Error(`Upload session "${sessionId}" not found`);
    }
    const scope = getCurrentScope();
    if (!scope) {
      throw new Error('Authenticated, unlocked session required to upload attachments.');
    }
    const { appConfig } = require('@/core/config');
    if (provider.isSimulatedDevProvider && !appConfig.useMockApi) {
      throw new Error('Simulated upload provider is prohibited when mock API mode is disabled.');
    }
    if (!session.file.localUri || !session.file.localUri.trim()) {
      throw new Error('Attachment upload requires an actual local file reference (localUri).');
    }
    const nativeExists = await attachmentAdapter.privateFileExists(session.file.localUri);
    if (nativeExists === false) {
      throw new Error('Local attachment file does not exist or is no longer accessible.');
    }
    const gen = this.operationGeneration;
    session.status = 'uploading';
    session.file.uploadState = 'uploading';
    try {
      const result = await provider.uploadAttachment(session, (pct) => {
        if (gen === this.operationGeneration && isSameScope(scope)) {
          session.progressPercentage = Math.max(0, Math.min(100, pct));
        }
      });
      if (gen !== this.operationGeneration || !isSameScope(scope)) {
        throw new Error('Upload cancelled due to session or workspace change.');
      }
      if (!result.serverAttachmentId || result.serverAttachmentId.startsWith('att_')) {
        throw new Error('Upload provider did not return a verified server-issued attachment ID.');
      }
      session.status = 'completed';
      session.chunksUploaded = session.chunksTotal;
      session.progressPercentage = 100;
      session.file.serverAttachmentId = result.serverAttachmentId;
      session.file.uploadState = 'uploaded';
      session.file.scanStatus = result.scanStatus;
      session.file.remoteUrl = result.remoteUrl;
      session.file.uploadedAtUtc = result.uploadedAtUtc ?? new Date().toISOString();
      this.cache.set(session.file.id, session.file);
      return { ...session };
    } catch (err) {
      session.status = 'failed';
      session.file.uploadState = 'failed';
      session.error = err instanceof Error ? err.message : 'Upload failed.';
      throw err;
    }
  }

  public async pollScanStatus(
    attachmentId: string,
    provider?: IAttachmentUploadProvider
  ): Promise<AttachmentScanStatus> {
    const cached = this.cache.get(attachmentId);
    if (!cached) {
      return 'PendingScan';
    }
    if (provider?.pollScanStatus) {
      const status = await provider.pollScanStatus(attachmentId);
      cached.scanStatus = status;
      return status;
    }
    return cached.scanStatus;
  }

  public getSubmittableServerAttachmentIds(
    attachments: Array<{
      name: string;
      uploadState?: FileMetadata['uploadState'];
      serverAttachmentId?: string;
    }>
  ): string[] {
    const ids: string[] = [];
    for (const att of attachments) {
      if (att.uploadState !== 'uploaded' || !att.serverAttachmentId) {
        throw new Error(`Attachment "${att.name}" has not been uploaded to the server.`);
      }
      ids.push(att.serverAttachmentId);
    }
    return ids;
  }

  public getCachedAttachment(id: string): FileMetadata | undefined {
    const scope = getCurrentScope();
    if (!scope) {
      return undefined;
    }
    const item = this.cache.get(id);
    if (!item) return undefined;
    if (
      item.ownership &&
      (item.ownership.accountId !== scope.accountId ||
        item.ownership.workspaceId !== scope.workspaceId)
    ) {
      return undefined;
    }
    return item;
  }

  public getUploadSession(sessionId: string): UploadSession | undefined {
    const scope = getCurrentScope();
    if (!scope) {
      return undefined;
    }
    const sess = this.uploadSessions.get(sessionId);
    if (!sess) return undefined;
    if (
      sess.ownership &&
      (sess.ownership.accountId !== scope.accountId ||
        sess.ownership.workspaceId !== scope.workspaceId)
    ) {
      return undefined;
    }
    return sess;
  }

  public async cleanupAbandonedFiles(): Promise<void> {
    await this.retryPendingDeletions();
    await this.withFileLifecycleLock(async () => {
      const durableSet = await this.getDurableProtectedSet();
      if (!durableSet) {
        return;
      }
      const protectedSet = new Set<string>([...this.getProtectedUris(), ...durableSet]);
      await attachmentAdapter.cleanupAbandonedFiles(Array.from(protectedSet));
    });
  }

  public clear(options?: { skipCleanup?: boolean }): void {
    this.operationGeneration++;
    for (const [id, meta] of this.cache.entries()) {
      if (meta.localUri) {
        this.unmarkFileReferenced(meta.localUri, `cache:${id}`);
      }
    }
    for (const [sid, sess] of this.uploadSessions.entries()) {
      if (sess.file.localUri) {
        this.unmarkFileReferenced(sess.file.localUri, `upload:${sid}`);
      }
    }
    this.cache.clear();
    this.uploadSessions.clear();
    this.deletedUris.clear();
    if (!options?.skipCleanup) {
      void this.cleanupAbandonedFiles().catch(() => undefined);
    }
  }
}

export const attachmentService = new AttachmentService();
