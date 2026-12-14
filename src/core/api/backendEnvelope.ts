import { AppError } from '@/core/errors/AppError';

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
