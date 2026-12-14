import { ProblemDetails } from '@/contracts/models';

export class AppError extends Error {
  public status: number;
  public details?: string;
  public fieldErrors?: Record<string, string[]>;
  public traceId?: string;

  constructor(problem: ProblemDetails) {
    super(problem.detail || problem.title || 'An unexpected error occurred');
    this.name = 'AppError';
    this.status = problem.status;
    this.details = problem.detail;
    this.fieldErrors = problem.errors;
    this.traceId = problem.traceId;
  }
}
