-- Ancestors of a lot (SDD §12.5): every edge on a path up from $1, at most $2 levels (≤ 50).
-- One row per distinct edge (UNION removes repeats reached through diamonds).
SELECT DISTINCT "parent_lot_id" AS "lot_id", "child_lot_id", "qty_g", MIN("depth") AS "depth"
FROM (
  WITH RECURSIVE "up" AS (
    SELECT e."parent_lot_id", e."child_lot_id", e."qty_g", 1 AS "depth"
    FROM "lineage_edge" e
    WHERE e."child_lot_id" = $1::uuid
    UNION
    SELECT e."parent_lot_id", e."child_lot_id", e."qty_g", "up"."depth" + 1
    FROM "lineage_edge" e
    JOIN "up" ON e."child_lot_id" = "up"."parent_lot_id"
    WHERE "up"."depth" < LEAST($2::int, 50)
  )
  SELECT * FROM "up"
) AS "paths"
GROUP BY "parent_lot_id", "child_lot_id", "qty_g"
