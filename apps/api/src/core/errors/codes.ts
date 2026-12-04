// Error catalog (SDD §12.3) + E_INTERNAL for unexpected failures.
export const ERROR_STATUS = {
  E_VALIDATION: 400,
  E_UNAUTHENTICATED: 401,
  E_FORBIDDEN: 403,
  E_NOT_FOUND: 404,
  E_CONFLICT_VERSION: 409,
  E_IDEMPOTENCY_MISMATCH: 409,
  E_QTY_EXCEEDS_AVAILABLE: 422,
  E_MASS_BALANCE: 422,
  E_LOT_NOT_USABLE: 422,
  E_NOT_HOLDER: 403,
  E_PARTNER_REQUIRED: 422,
  E_SPEC_NOT_APPROVED: 422,
  E_SOD_SIGNER_IS_SUBMITTER: 403,
  E_SOD_CREATOR_DECIDES: 403,
  E_DISPOSITION_SUM: 422,
  E_RESERVED_HUMAN_ONLY: 403,
  E_CONFIRMATION_REQUIRED: 403,
  E_CONFIRMATION_INVALID: 403,
  E_RATE_LIMITED: 429,
  E_COPILOT_QUOTA: 429,
  E_INTERNAL: 500,
} as const satisfies Record<string, number>;

export type ErrorCode = keyof typeof ERROR_STATUS;

export const ERROR_CODES = Object.keys(ERROR_STATUS) as ErrorCode[];

/** Default English message per code; handlers may pass a more specific one. */
export const ERROR_MESSAGE: Record<ErrorCode, string> = {
  E_VALIDATION: 'The request is invalid.',
  E_UNAUTHENTICATED: 'Sign in to continue.',
  E_FORBIDDEN: 'You do not have permission to do this.',
  E_NOT_FOUND: 'Not found.',
  E_CONFLICT_VERSION: 'This record was changed by someone else. Reload and try again.',
  E_IDEMPOTENCY_MISMATCH: 'This request key was already used with a different body.',
  E_QTY_EXCEEDS_AVAILABLE: 'The quantity exceeds what is available.',
  E_MASS_BALANCE: 'Inputs must equal outputs plus losses exactly.',
  E_LOT_NOT_USABLE: 'This lot cannot be used in its current state.',
  E_NOT_HOLDER: 'Only the organisation holding this lot can do this.',
  E_PARTNER_REQUIRED: 'An active partner link is required.',
  E_SPEC_NOT_APPROVED: 'The spec version is not approved.',
  E_SOD_SIGNER_IS_SUBMITTER: 'The submitter of a result set cannot sign it.',
  E_SOD_CREATOR_DECIDES: 'The creator or submitter of a lot cannot decide its QA disposition.',
  E_DISPOSITION_SUM: 'Allocations must add up to the quantity under review.',
  E_RESERVED_HUMAN_ONLY: 'This action is reserved for a person and cannot be done by the Copilot.',
  E_CONFIRMATION_REQUIRED: 'This action needs your confirmation.',
  E_CONFIRMATION_INVALID: 'The confirmation is invalid or has expired.',
  E_RATE_LIMITED: 'Too many requests. Please wait and try again.',
  E_COPILOT_QUOTA: 'The Copilot has reached its quota for today.',
  E_INTERNAL: 'Something went wrong on our side.',
};
