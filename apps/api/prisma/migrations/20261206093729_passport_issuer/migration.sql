-- P47: the issuing org of a passport (the holder when it was published; the lot may move on).
-- NOT NULL without a default is safe: no passport rows exist before passport.publish (P47).
-- AlterTable
ALTER TABLE "passport" ADD COLUMN     "org_id" UUID NOT NULL;

-- CreateIndex
CREATE INDEX "passport_org_id_idx" ON "passport"("org_id");

-- AddForeignKey
ALTER TABLE "passport" ADD CONSTRAINT "passport_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
