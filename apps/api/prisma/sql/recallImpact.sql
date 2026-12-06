-- Recall impact (SDD §12.5, §13.5): the root ∪ its ancestors ∪ every descendant of those, distinct,
-- with the lot's state and its holder org's name. The recursion carries only the lot id: UNION
-- removes repeats, so each lot is visited once and the query ends even on a corrupt (cyclic) graph.
-- The whole lineage is covered (no depth cap): a recall must not miss a far relative.
WITH RECURSIVE "up" AS (
  SELECT e."parent_lot_id" AS "id"
  FROM "lineage_edge" e WHERE e."child_lot_id" = $1::uuid
  UNION
  SELECT e."parent_lot_id"
  FROM "lineage_edge" e JOIN "up" ON e."child_lot_id" = "up"."id"
),
"roots" AS (
  SELECT $1::uuid AS "id"
  UNION
  SELECT "id" FROM "up"
),
"down" AS (
  SELECT e."child_lot_id" AS "id"
  FROM "lineage_edge" e WHERE e."parent_lot_id" IN (SELECT "id" FROM "roots")
  UNION
  SELECT e."child_lot_id"
  FROM "lineage_edge" e JOIN "down" ON e."parent_lot_id" = "down"."id"
),
"impact" AS (
  SELECT "id" FROM "roots"
  UNION
  SELECT "id" FROM "down"
)
SELECT l."id", l."code", l."status", l."qty_g", l."holder_org_id", l."origin_org_id", l."recalled_at",
       o."name" AS "holder_name",
       EXISTS (SELECT 1 FROM "investigation_flag" f WHERE f."lot_id" = l."id" AND f."status" = 'OPEN') AS "flagged"
FROM "impact" i
JOIN "lot" l ON l."id" = i."id"
JOIN "organization" o ON o."id" = l."holder_org_id"
ORDER BY l."code"
