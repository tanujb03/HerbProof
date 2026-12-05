-- Lock lots for an operation (R1). Sorted by id so concurrent operations take locks in the same
-- order and can't deadlock. Rows stay locked until the transaction commits or rolls back.
SELECT "id", "qty_g", "status", "holder_org_id", "recalled_at", "row_version"
FROM "lot"
WHERE "id" = ANY($1::uuid[])
ORDER BY "id"
FOR UPDATE
