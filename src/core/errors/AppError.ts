import { ProblemDetails } from '@/contracts/models';
import { SupportedLanguage, translateForLanguage } from '@/i18n';

export type AppErrorKind =
  | 'network'
  | 'tls'
  | 'timeout'
  | 'not_implemented'
  | 'auth'
  | 'forbidden'
  | 'validation'
  | 'duplicate'
  | 'conflict'
  | 'invalid_workflow_transition'
  | 'attendance_restricted'
  | 'server'
  | 'config'
  | 'dev_mock_blocked'
  | 'unknown';

export function inferAppErrorKind(status: number, detail?: string, code?: string): AppErrorKind {
  if (code === 'DEV_MOCK_API_BLOCKED') return 'dev_mock_blocked';
  if (code === 'INVALID_OTP') return 'auth';
  if (code === 'DUPLICATE_RECORD') return 'duplicate';
  if (code === 'INVALID_WORKFLOW_TRANSITION') return 'invalid_workflow_transition';
  if (code === 'MANAGER_ATTENDANCE_RESTRICTED') return 'attendance_restricted';
  if (status === 0) return 'network';
  if (status === 408) return 'timeout';
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404 || status === 501) return 'not_implemented';
  if (status === 409 || status === 428) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status === 500 && detail?.includes('API_BASE_URL')) return 'config';
  if (status >= 500) return 'server';
  return 'unknown';
}

export class AppError extends Error {
  public status: number;
  public kind: AppErrorKind;
  public code?: string;
  public details?: string;
  public fieldErrors?: Record<string, string[]>;
  public traceId?: string;

  constructor(problem: ProblemDetails & { kind?: AppErrorKind; code?: string }) {
    super(problem.detail || problem.title || 'An unexpected error occurred');
    this.name = 'AppError';
    this.status = problem.status;
    this.code = problem.code;
    this.kind = problem.kind ?? inferAppErrorKind(problem.status, problem.detail, problem.code);
    this.details = problem.detail;
    this.fieldErrors = problem.errors;
    this.traceId = problem.traceId;
  }
}

export function getLocalizedErrorMessage(
  error: unknown,
  lang: SupportedLanguage = 'en'
): string {
  if (error instanceof AppError) {
    if (error.code === 'INVALID_OTP') {
      return translateForLanguage(lang, 'errors.invalidOtp');
    }
    switch (error.kind) {
      case 'network':
        return translateForLanguage(lang, 'errors.networkUnavailable');
      case 'tls':
        return translateForLanguage(lang, 'errors.tlsError');
      case 'timeout':
        return translateForLanguage(lang, 'errors.requestTimeout');
      case 'config':
        return translateForLanguage(lang, 'errors.configError');
      case 'not_implemented':
        return translateForLanguage(lang, 'errors.endpointUnavailable');
      case 'server':
        return translateForLanguage(lang, 'errors.backendUnavailable');
      case 'auth':
        return translateForLanguage(lang, 'errors.sessionExpired');
      case 'forbidden':
        return translateForLanguage(lang, 'errors.accessDenied');
      case 'validation':
        return translateForLanguage(lang, 'errors.validationFailed');
      case 'duplicate':
        return translateForLanguage(lang, 'errors.duplicateRecord');
      case 'conflict':
        return translateForLanguage(lang, 'errors.conflict');
      case 'invalid_workflow_transition':
        return translateForLanguage(lang, 'errors.invalidWorkflowTransition');
      case 'attendance_restricted':
        return translateForLanguage(lang, 'errors.attendanceRestricted');
      case 'dev_mock_blocked':
        return translateForLanguage(lang, 'errors.devMockBlocked');
      default:
        return translateForLanguage(lang, 'errors.unknown');
    }
  }
  return translateForLanguage(lang, 'errors.unknown');
}
