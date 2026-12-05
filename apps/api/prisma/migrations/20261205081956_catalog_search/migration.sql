-- material.search (P20): trigram similarity on botanical names (SDD §12.4).
-- pg_trgm ships with Postgres contrib and is available on Neon.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX "material_botanical_name_trgm_idx" ON "material" USING gin ("botanical_name" gin_trgm_ops);
