import { AppError } from '@/core/errors/AppError';
import type { ProblemDetails } from '@/contracts/models';

/**
 * Standard backend response envelope (DirectorDashboard-BackEnd: TaskApp.Application.Models.ApiResponse<T>).
 * Serialized by ASP.NET Core System.Text.Json using camelCase property names.
 */
export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message?: string | null;
  data?: T | null;
  errors?: string[] | null;
  timestamp?: string;
}

/**
 * Standard backend paginated response (DirectorDashboard-BackEnd: TaskApp.Application.Models.PagedResult<T>).
 */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/**
 * Standard backend query parameters (DirectorDashboard-BackEnd: TaskApp.Application.DTOs.Queries.BaseQueryParameters).
 */
export interface BaseQueryParameters {
  pageNumber?: number;
  pageSize?: number;
  searchTerm?: string;
  sortBy?: string;
  sortDescending?: boolean;
  /**
   * Backend defaults `IsActive` to `true` when omitted.
   * Pass `null` to request all records (active + inactive), serialized as `isActive=''`.
   */
  isActive?: boolean | null;
}

export function isApiResponseEnvelope(value: unknown): value is ApiResponse<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    typeof (value as ApiResponse<unknown>).success === 'boolean' &&
    'statusCode' in value &&
    typeof (value as ApiResponse<unknown>).statusCode === 'number'
  );
}

/**
 * Converts a backend ApiResponse failure payload into a typed AppError.
 */
export function buildAppErrorFromApiResponse(
  envelope: ApiResponse<unknown>,
  fallbackStatus = 500
): AppError {
  const status = envelope.statusCode || fallbackStatus;
  const firstError = envelope.errors && envelope.errors.length > 0 ? envelope.errors[0] : undefined;
  const detail = firstError || envelope.message || 'An unexpected server error occurred.';
  const isDuplicate =
    status === 409 ||
    /already exists|duplicate/i.test(detail) ||
    /already exists|duplicate/i.test(envelope.message || '');

  return new AppError({
    title: envelope.message || 'Request Failed',
    status,
    detail,
    code: isDuplicate ? 'DUPLICATE_RECORD' : undefined,
    kind: isDuplicate ? 'duplicate' : undefined,
    errors:
      envelope.errors && envelope.errors.length > 0
        ? { _general: [...envelope.errors] }
        : undefined,
  });
}

/**
 * Unwraps `ApiResponse<T>` from the central API client, throwing `AppError` on envelope-level failure
 * or missing/invalid payload.
 */
export function unwrapApiResponse<T>(
  raw: unknown,
  options?: { allowNullData?: boolean }
): T {
  if (!isApiResponseEnvelope(raw)) {
    throw new AppError({
      title: 'Invalid Response',
      status: 500,
      kind: 'unknown',
      detail: 'Server returned an unexpected response format.',
    });
  }

  if (!raw.success) {
    throw buildAppErrorFromApiResponse(raw);
  }

  if ((raw.data === undefined || raw.data === null) && !options?.allowNullData) {
    throw new AppError({
      title: 'Missing Data',
      status: raw.statusCode || 500,
      kind: 'unknown',
      detail: raw.message || 'Response payload did not include expected data.',
    });
  }

  return raw.data as T;
}

/**
 * Unwraps `ApiResponse<PagedResult<T>>` and validates pagination fields.
 */
export function unwrapPagedResult<T>(raw: unknown): PagedResult<T> {
  const data = unwrapApiResponse<PagedResult<T>>(raw);

  if (
    typeof data !== 'object' ||
    data === null ||
    !Array.isArray(data.items) ||
    typeof data.totalCount !== 'number'
  ) {
    throw new AppError({
      title: 'Invalid Paged Response',
      status: 500,
      kind: 'unknown',
      detail: 'Server returned an invalid paginated dataset.',
    });
  }

  return {
    items: data.items,
    totalCount: data.totalCount,
    pageNumber: typeof data.pageNumber === 'number' ? data.pageNumber : 1,
    pageSize: typeof data.pageSize === 'number' ? data.pageSize : data.items.length,
    totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
    hasPreviousPage: Boolean(data.hasPreviousPage),
    hasNextPage: Boolean(data.hasNextPage),
  };
}

/**
 * Serializes `BaseQueryParameters` (and extra master-specific filters) for Axios `params`.
 * Because ASP.NET Core `BaseQueryParameters.IsActive` defaults to `true` when omitted,
 * `isActive: null` ("All" filter) is explicitly sent as `isActive: ''`.
 */
export function buildMasterQueryParams(
  params: BaseQueryParameters,
  extra?: Record<string, string | number | boolean | null | undefined>
): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {};

  if (typeof params.pageNumber === 'number' && params.pageNumber >= 1) {
    query.pageNumber = params.pageNumber;
  }
  if (typeof params.pageSize === 'number' && params.pageSize >= 1) {
    query.pageSize = params.pageSize;
  }
  if (typeof params.searchTerm === 'string' && params.searchTerm.trim().length > 0) {
    query.searchTerm = params.searchTerm.trim();
  }
  if (typeof params.sortBy === 'string' && params.sortBy.trim().length > 0) {
    query.sortBy = params.sortBy.trim();
  }
  if (typeof params.sortDescending === 'boolean') {
    query.sortDescending = params.sortDescending;
  }
  if (params.isActive === true || params.isActive === false) {
    query.isActive = params.isActive;
  } else if (params.isActive === null) {
    query.isActive = '';
  }

  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined && value !== null && value !== '') {
        query[key] = value;
      }
    }
  }

  return query;
}

export function mapAxiosError(error: any, status?: number): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error?.response?.data) {
    if (isApiResponseEnvelope(error.response.data)) {
      return buildAppErrorFromApiResponse(error.response.data, status ?? 500);
    }
    const problem: ProblemDetails = error.response.data;
    return new AppError({ ...problem, status: problem.status ?? status ?? 500 });
  }
  const rawMessage = String(error?.message || '');
  const rawCode = String(error?.code || '');
  const isTimeout = rawCode === 'ECONNABORTED' || /timeout/i.test(rawMessage);
  const isTlsFailure =
    !error?.response &&
    /cert|ssl|tls|handshake|trust anchor|self.signed|unable to verify/i.test(
      `${rawCode} ${rawMessage}`
    );
  const isNetwork = !error?.response && !isTimeout && !isTlsFailure;
  return new AppError({
    title: isTimeout
      ? 'Request Timeout'
      : isTlsFailure
        ? 'TLS Certificate Error'
        : isNetwork
          ? 'Backend Unavailable'
          : 'Network or server error',
    status: isTimeout ? 408 : isTlsFailure || isNetwork ? 0 : status || 500,
    kind: isTimeout ? 'timeout' : isTlsFailure ? 'tls' : isNetwork ? 'network' : undefined,
    detail: rawMessage || 'Unable to reach SCIPL Office API.',
  });
}

export function isJwtExpiringSoon(token: string, skewSeconds = 30): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decodeBase64 =
      typeof globalThis.atob === 'function'
        ? globalThis.atob(padded)
        : typeof Buffer !== 'undefined'
          ? Buffer.from(padded, 'base64').toString('utf8')
          : null;
    if (!decodeBase64) {
      return false;
    }
    const payload = JSON.parse(decodeBase64) as { exp?: unknown };
    if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return false;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return payload.exp <= nowSeconds + skewSeconds;
  } catch {
    return false;
  }
}

export function isAuthLifecycleUrl(url: string | undefined): boolean {
  const lower = (url || '').toLowerCase();
  return (
    lower.includes('/auth/refresh') ||
    lower.includes('/auth/otp') ||
    lower.includes('/auth/send-otp') ||
    lower.includes('/auth/verify-otp') ||
    lower.includes('/auth/revoke-token')
  );
}

export function normalizeApiRequestUrl(url: string | undefined, baseUrl: string): string | undefined {
  if (url && url.startsWith('/api/') && baseUrl.replace(/\/+$/, '').toLowerCase().endsWith('/api')) {
    return url.slice(4);
  }
  return url;
}

export interface SessionOwnershipSnapshot {
  _requestSessionGeneration?: number;
  _requestAccountId?: string | null;
  _requestOrganisationId?: string | null;
}

export function isMatchingSessionOwnership(
  tracked: SessionOwnershipSnapshot | undefined,
  currentGeneration: number,
  currentUserId: string | null,
  currentOrganisationId?: string | null,
  checkOrganisation: boolean = false
): boolean {
  if (!tracked) return true;
  const sameGen =
    tracked._requestSessionGeneration === undefined ||
    tracked._requestSessionGeneration === currentGeneration;
  const sameAcc = !tracked._requestAccountId || tracked._requestAccountId === currentUserId;
  const sameOrg = !checkOrganisation || tracked._requestOrganisationId === currentOrganisationId;
  return sameGen && sameAcc && sameOrg;
}

export function sessionChangedError(detail: string): AppError {
  return new AppError({ title: 'Session Changed', status: 401, detail });
}
