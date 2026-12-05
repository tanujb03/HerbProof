/*
  Warnings:

  - Added the required column `mime` to the `evidence_blob` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "evidence_blob" ADD COLUMN     "mime" TEXT NOT NULL;

-- Hand-written guards (P23, SDD §17 Files): only sniffed PDF/PNG/JPEG/WebP, at most 5 MB.
ALTER TABLE "evidence_blob" ADD CONSTRAINT "evidence_blob_mime_allowed"
  CHECK ("mime" IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp'));
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_mime_allowed"
  CHECK ("mime" IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp'));
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_size_cap"
  CHECK ("size_bytes" > 0 AND "size_bytes" <= 5242880);
