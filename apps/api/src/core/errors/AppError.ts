import { ERROR_MESSAGE, ERROR_STATUS, type ErrorCode } from './codes.js';

export interface AppErrorOptions {
  message?: string;
  details?: unknown;
  field?: string;
  cause?: unknown;
}

/** The only error type domain code throws. The HTTP status comes from the code. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;
  readonly field?: string;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    super(options.message ?? ERROR_MESSAGE[code], { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.status = ERROR_STATUS[code];
    if (options.details !== undefined) this.details = options.details;
    if (options.field !== undefined) this.field = options.field;
  }
}
