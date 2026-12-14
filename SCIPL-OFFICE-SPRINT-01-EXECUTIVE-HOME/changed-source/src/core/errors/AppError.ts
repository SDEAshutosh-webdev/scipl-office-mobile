import { ProblemDetails } from '@/contracts/models';

export type AppErrorKind =
  | 'network'
  | 'timeout'
  | 'not_implemented'
  | 'auth'
  | 'forbidden'
  | 'validation'
  | 'server'
  | 'config'
  | 'dev_mock_blocked'
  | 'unknown';

export function inferAppErrorKind(status: number, detail?: string): AppErrorKind {
  if (status === 0) return 'network';
  if (status === 408) return 'timeout';
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404 || status === 501) return 'not_implemented';
  if (status === 400 || status === 409 || status === 422 || status === 428) return 'validation';
  if (status === 500 && detail?.includes('API_BASE_URL')) return 'config';
  if (status >= 500) return 'server';
  return 'unknown';
}

export class AppError extends Error {
  public status: number;
  public kind: AppErrorKind;
  public details?: string;
  public fieldErrors?: Record<string, string[]>;
  public traceId?: string;

  constructor(problem: ProblemDetails & { kind?: AppErrorKind }) {
    super(problem.detail || problem.title || 'An unexpected error occurred');
    this.name = 'AppError';
    this.status = problem.status;
    this.kind = problem.kind ?? inferAppErrorKind(problem.status, problem.detail);
    this.details = problem.detail;
    this.fieldErrors = problem.errors;
    this.traceId = problem.traceId;
  }
}
