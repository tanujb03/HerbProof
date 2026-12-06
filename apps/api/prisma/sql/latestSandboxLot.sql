-- The latest audit event touching a submitted lot of a sandbox org (landing page "live lot", P47).
SELECT l."code", l."status", l."recalled_at", a."created_at",
       EXISTS (SELECT 1 FROM "investigation_flag" f WHERE f."lot_id" = l."id" AND f."status" = 'OPEN') AS "flagged"
FROM "audit_event" a
JOIN "organization" o ON o."id" = a."org_id" AND o."is_sandbox"
JOIN "lot" l ON l."id" = a."entity_id" AND l."code" IS NOT NULL
WHERE a."entity_type" = 'LOT'
ORDER BY a."id" DESC
LIMIT 1
