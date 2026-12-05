-- AlterTable
ALTER TABLE "lot" ADD COLUMN     "collector_names" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "package_count" INTEGER,
ADD COLUMN     "package_type" TEXT,
ADD COLUMN     "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "code" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "lot_holder_org_id_updated_at_id_idx" ON "lot"("holder_org_id", "updated_at" DESC, "id" DESC);

-- Hand-written guards (P22).
ALTER TABLE "lot" ADD CONSTRAINT "lot_package_count_nonneg" CHECK ("package_count" IS NULL OR "package_count" >= 0);
-- Only a DRAFT may lack its human code; every submitted lot has one.
ALTER TABLE "lot" ADD CONSTRAINT "lot_code_after_draft" CHECK ("status" = 'DRAFT' OR "code" IS NOT NULL);
