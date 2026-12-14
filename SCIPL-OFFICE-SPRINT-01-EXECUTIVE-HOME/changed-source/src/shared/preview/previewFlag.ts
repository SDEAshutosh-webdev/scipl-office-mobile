import { appConfig } from '@/core/config';

/**
 * Returns true ONLY in development builds when ENABLE_DEV_UI_PREVIEW is explicitly enabled.
 * Always returns false in release builds (!__DEV__).
 */
export function isDevUiPreviewActive(): boolean {
  return typeof __DEV__ !== 'undefined' && Boolean(__DEV__) && appConfig.enableDevUiPreview;
}

/**
 * Guards real repositories against ever receiving synthetic preview IDs.
 */
export function isPreviewEntityId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith('preview-');
}
