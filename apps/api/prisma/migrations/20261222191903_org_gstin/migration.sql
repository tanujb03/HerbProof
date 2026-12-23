-- AlterTable
ALTER TABLE "organization" ADD COLUMN     "gstin" TEXT;

-- Same rule as the shared zod pattern, so bad input can never be stored.
ALTER TABLE "organization" ADD CONSTRAINT "organization_gstin_format"
  CHECK ("gstin" IS NULL OR "gstin" ~ '^[0-9]{2}[A-Z0-9]{13}$');
