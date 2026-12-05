-- CreateTable
CREATE TABLE "storage_counter" (
    "scope" TEXT NOT NULL,
    "bytes" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "storage_counter_pkey" PRIMARY KEY ("scope")
);

-- Hand-written (storage budget): counters never go negative; seeded from existing files.
ALTER TABLE "storage_counter" ADD CONSTRAINT "storage_counter_nonneg" CHECK ("bytes" >= 0);

INSERT INTO "storage_counter" ("scope", "bytes")
SELECT 'GLOBAL', COALESCE(SUM(octet_length("bytes")), 0) FROM "evidence_blob";

INSERT INTO "storage_counter" ("scope", "bytes")
SELECT 'SANDBOX', COALESCE(SUM(e."size_bytes"), 0)
FROM "evidence" e JOIN "organization" o ON o."id" = e."org_id"
WHERE o."is_sandbox";

INSERT INTO "storage_counter" ("scope", "bytes")
SELECT 'ORG:' || e."org_id", SUM(e."size_bytes")
FROM "evidence" e JOIN "organization" o ON o."id" = e."org_id"
WHERE NOT o."is_sandbox"
GROUP BY e."org_id";
