-- P48: let the sandbox reset delete SIGNED/SUPERSEDED result sets (and their results) of SANDBOX
-- orgs only, and only inside a reset transaction (SET LOCAL herbproof.sandbox_reset = 'on').
-- R3 is unchanged for real organisations: signed rows can never be updated, and never deleted.

CREATE OR REPLACE FUNCTION sandbox_reset_allows(order_id uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('herbproof.sandbox_reset', true), '') = 'on'
     AND EXISTS (
       SELECT 1
       FROM "test_order" t
       JOIN "organization" o ON o."id" = t."requesting_org_id"
       WHERE t."id" = order_id AND o."is_sandbox"
     );
$$;

CREATE OR REPLACE FUNCTION result_set_immutable_when_signed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" IN ('SIGNED', 'SUPERSEDED') AND NOT sandbox_reset_allows(OLD."test_order_id") THEN
      RAISE EXCEPTION 'result_set % is % and cannot be deleted', OLD."id", OLD."status";
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."status" = 'SUPERSEDED' THEN
    RAISE EXCEPTION 'result_set % is SUPERSEDED and immutable', OLD."id";
  END IF;

  IF OLD."status" = 'SIGNED' THEN
    IF NEW."status" = 'SUPERSEDED'
       AND (to_jsonb(NEW) - 'status' - 'row_version') = (to_jsonb(OLD) - 'status' - 'row_version') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'result_set % is SIGNED and immutable (only SIGNED -> SUPERSEDED is allowed)', OLD."id";
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION result_frozen_when_set_signed() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  set_status "ResultSetStatus";
  set_order uuid;
BEGIN
  SELECT "status", "test_order_id" INTO set_status, set_order FROM "result_set"
  WHERE "id" = (CASE WHEN TG_OP = 'INSERT' THEN NEW."result_set_id" ELSE OLD."result_set_id" END);

  IF set_status IN ('SIGNED', 'SUPERSEDED')
     AND NOT (TG_OP = 'DELETE' AND sandbox_reset_allows(set_order)) THEN
    RAISE EXCEPTION 'results of a % result set cannot be changed', set_status;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW."result_set_id" <> OLD."result_set_id" THEN
    RAISE EXCEPTION 'a result cannot move to another result set';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
