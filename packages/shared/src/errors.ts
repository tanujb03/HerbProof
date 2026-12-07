// Error codes the API can return (SDD §12.3 + module codes). Mirrors apps/api/src/core/errors/codes.ts;
// apps/api/test/errors.test.ts fails if they drift.
export const ERROR_CODES = [
  'E_VALIDATION',
  'E_UNAUTHENTICATED',
  'E_FORBIDDEN',
  'E_NOT_FOUND',
  'E_CONFLICT_VERSION',
  'E_IDEMPOTENCY_MISMATCH',
  'E_QTY_EXCEEDS_AVAILABLE',
  'E_MASS_BALANCE',
  'E_LOT_NOT_USABLE',
  'E_NOT_HOLDER',
  'E_PARTNER_REQUIRED',
  'E_SPEC_NOT_APPROVED',
  'E_SOD_SIGNER_IS_SUBMITTER',
  'E_SOD_CREATOR_DECIDES',
  'E_DISPOSITION_SUM',
  'E_RESERVED_HUMAN_ONLY',
  'E_CONFIRMATION_REQUIRED',
  'E_CONFIRMATION_INVALID',
  'E_RATE_LIMITED',
  'E_COPILOT_QUOTA',
  'E_ALREADY_EXISTS',
  'E_LAST_ADMIN',
  'E_INVITE_EXPIRED',
  'E_INVITE_USED',
  'E_INVITE_EMAIL_MISMATCH',
  'E_STORAGE_FULL',
  'E_ORG_QUOTA',
  'E_SANDBOX_RESETTING',
  'E_INTERNAL',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiError {
  ok: false;
  error: { code: ErrorCode; message: string; details?: unknown; field?: string };
}
