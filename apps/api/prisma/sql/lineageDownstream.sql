-- Descendants of a lot (SDD §12.5): every edge on a path down from $1, at most $2 levels (≤ 50).
SELECT "parent_lot_id", "child_lot_id" AS "lot_id", "qty_g", MIN("depth") AS "depth"
FROM (
  WITH RECURSIVE "down" AS (
    SELECT e."parent_lot_id", e."child_lot_id", e."qty_g", 1 AS "depth"
    FROM "lineage_edge" e
    WHERE e."parent_lot_id" = $1::uuid
    UNION
    SELECT e."parent_lot_id", e."child_lot_id", e."qty_g", "down"."depth" + 1
    FROM "lineage_edge" e
    JOIN "down" ON e."parent_lot_id" = "down"."child_lot_id"
    WHERE "down"."depth" < LEAST($2::int, 50)
  )
  SELECT * FROM "down"
) AS "paths"
GROUP BY "parent_lot_id", "child_lot_id", "qty_g"
