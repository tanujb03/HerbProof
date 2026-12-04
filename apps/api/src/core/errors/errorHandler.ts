import { z } from 'zod';

import { AppError } from './AppError.js';
import { ERROR_MESSAGE, ERROR_STATUS, type ErrorCode } from './codes.js';

import type { ErrorRequestHandler } from 'express';

interface ErrorBody {
  ok: false;
  error: { code: ErrorCode; message: string; details?: unknown; field?: string };
}

function isBodyParserError(err: unknown): err is { status: number; type: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    'status' in err &&
    typeof err.status === 'number' &&
    err.status >= 400 &&
    err.status < 500
  );
}

/** Last middleware: every failure leaves the API as `{ ok:false, error }` (SDD §12.2). */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  let status: number;
  let body: ErrorBody;

  if (err instanceof AppError) {
    status = err.status;
    body = { ok: false, error: { code: err.code, message: err.message } };
    if (err.details !== undefined) body.error.details = err.details;
    if (err.field !== undefined) body.error.field = err.field;
  } else if (err instanceof z.ZodError) {
    status = ERROR_STATUS.E_VALIDATION;
    body = {
      ok: false,
      error: {
        code: 'E_VALIDATION',
        message: ERROR_MESSAGE.E_VALIDATION,
        details: z.flattenError(err),
      },
    };
  } else if (isBodyParserError(err)) {
    // Malformed JSON or an oversized body from express.json().
    status = ERROR_STATUS.E_VALIDATION;
    body = { ok: false, error: { code: 'E_VALIDATION', message: ERROR_MESSAGE.E_VALIDATION } };
  } else {
    status = ERROR_STATUS.E_INTERNAL;
    body = { ok: false, error: { code: 'E_INTERNAL', message: ERROR_MESSAGE.E_INTERNAL } };
    // Full error goes to the log with the request id; the client never sees the stack.
    req.log.error({ err, requestId: req.id }, 'unhandled error');
  }

  res.status(status).json(body);
};
