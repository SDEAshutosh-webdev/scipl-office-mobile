import { AppError } from '@/core/errors/AppError';
import { RestoreErrorKind } from './session.types';

export function isDefinitiveSessionRejection(err: unknown): boolean {
  if (err instanceof AppError) {
    if (err.status === 401 || err.status === 403) {
      return true;
    }
    if (
      (err.status === 400 || err.status === 404) &&
      /refresh|token|revoked|expired|deactivated|inactive|unauthorized|session/i.test(
        `${err.message || ''} ${err.details ? JSON.stringify(err.details) : ''}`
      )
    ) {
      return true;
    }
    return false;
  }
  const maybeStatus =
    (err as { response?: { status?: number }; status?: number } | null)?.response?.status ??
    (err as { status?: number } | null)?.status;
  return maybeStatus === 401 || maybeStatus === 403;
}

export function classifyRestoreError(err: unknown): {
  kind: Exclude<RestoreErrorKind, null>;
  message: string | null;
} {
  if (err instanceof AppError) {
    if (err.kind === 'timeout' || err.status === 408) {
      return { kind: 'timeout', message: err.message || null };
    }
    if (err.kind === 'network' || err.kind === 'tls' || err.status === 0) {
      return { kind: 'network', message: err.message || null };
    }
    return { kind: 'server_unavailable', message: err.message || null };
  }
  const message = err instanceof Error ? err.message : null;
  if (message && /storage|keychain|keystore/i.test(message)) {
    return { kind: 'storage', message };
  }
  return { kind: 'server_unavailable', message };
}
