-- The lot behind the latest sandbox audit event about a lot or an investigation flag on a lot
-- (landing page "live lot", P47/P48). Real organisations are never shown.
SELECT l."code", l."status", l."recalled_at", a."created_at",
       EXISTS (SELECT 1 FROM "investigation_flag" f WHERE f."lot_id" = l."id" AND f."status" = 'OPEN') AS "flagged"
FROM "audit_event" a
JOIN "organization" o ON o."id" = a."org_id" AND o."is_sandbox"
LEFT JOIN "investigation_flag" fl ON a."entity_type" = 'INVESTIGATION_FLAG' AND fl."id" = a."entity_id"
JOIN "lot" l ON l."id" = COALESCE(fl."lot_id", a."entity_id") AND l."code" IS NOT NULL
WHERE a."entity_type" IN ('LOT', 'INVESTIGATION_FLAG')
ORDER BY a."id" DESC
LIMIT 1
