import { NativeModules } from 'react-native';

export type AttachmentCameraPermission = 'granted' | 'denied' | 'blocked';

export interface NativeAttachmentPickResult {
  cancelled: boolean;
  uri?: string;
  name?: string;
  mimeType?: string;
  sizeBytes?: number;
  magicHex?: string;
  sha256?: string;
}

interface NativeAttachmentBridge {
  isCameraAvailable?: () => Promise<boolean>;
  requestCameraPermission?: () => Promise<AttachmentCameraPermission>;
  pickDocument?: (
    sessionId: string,
    ownerScope: string,
    allowedMimeTypes: string[]
  ) => Promise<NativeAttachmentPickResult>;
  capturePhoto?: (
    sessionId: string,
    ownerScope: string
  ) => Promise<NativeAttachmentPickResult>;
  deletePrivateFile?: (uriString: string) => Promise<boolean>;
  privateFileExists?: (uriString: string) => Promise<boolean>;
  cleanupAbandonedFiles?: (protectedUris: string[]) => Promise<boolean>;
}

export class NativeAttachmentAdapter {
  private getNative(): NativeAttachmentBridge | null {
    const mod = (NativeModules as { NativeAttachment?: NativeAttachmentBridge }).NativeAttachment;
    return mod ?? null;
  }

  public async isCameraAvailable(): Promise<boolean> {
    const native = this.getNative();
    if (!native || typeof native.isCameraAvailable !== 'function') {
      return false;
    }
    try {
      return Boolean(await native.isCameraAvailable());
    } catch {
      return false;
    }
  }

  public async requestCameraPermission(): Promise<AttachmentCameraPermission> {
    const native = this.getNative();
    if (!native || typeof native.requestCameraPermission !== 'function') {
      return 'denied';
    }
    return native.requestCameraPermission();
  }

  public async pickDocument(
    sessionId: string,
    ownerScope: string,
    allowedMimeTypes: readonly string[]
  ): Promise<NativeAttachmentPickResult> {
    const native = this.getNative();
    if (!native || typeof native.pickDocument !== 'function') {
      throw new Error('Native document picker module is unavailable.');
    }
    return native.pickDocument(sessionId, ownerScope, [...allowedMimeTypes]);
  }

  public async capturePhoto(
    sessionId: string,
    ownerScope: string
  ): Promise<NativeAttachmentPickResult> {
    const native = this.getNative();
    if (!native || typeof native.capturePhoto !== 'function') {
      throw new Error('Native camera capture module is unavailable.');
    }
    return native.capturePhoto(sessionId, ownerScope);
  }

  public async deletePrivateFile(uriString: string): Promise<void> {
    const native = this.getNative();
    if (!native || typeof native.deletePrivateFile !== 'function') {
      return;
    }
    const ok = await native.deletePrivateFile(uriString);
    if (ok === false) {
      throw new Error('Native attachment deletion returned false.');
    }
  }

  public async privateFileExists(uriString: string): Promise<boolean | null> {
    const native = this.getNative();
    if (!native || typeof native.privateFileExists !== 'function') {
      return null;
    }
    return Boolean(await native.privateFileExists(uriString));
  }

  public async cleanupAbandonedFiles(protectedUris: string[]): Promise<void> {
    const native = this.getNative();
    if (!native || typeof native.cleanupAbandonedFiles !== 'function') {
      return;
    }
    await native.cleanupAbandonedFiles(protectedUris);
  }
}

export const attachmentAdapter = new NativeAttachmentAdapter();
