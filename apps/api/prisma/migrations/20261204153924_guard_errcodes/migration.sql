-- Guards raise the default SQLSTATE P0001 (raise_exception) instead of 23001 (restrict_violation):
-- Prisma maps 23001 to P2003 "Foreign key constraint violated", which misdescribes these errors.

CREATE OR REPLACE FUNCTION audit_event_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_event is append-only';
END;
$$;

CREATE OR REPLACE FUNCTION result_set_immutable_when_signed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" IN ('SIGNED', 'SUPERSEDED') THEN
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
BEGIN
  SELECT "status" INTO set_status FROM "result_set"
  WHERE "id" = (CASE WHEN TG_OP = 'INSERT' THEN NEW."result_set_id" ELSE OLD."result_set_id" END);

  IF set_status IN ('SIGNED', 'SUPERSEDED') THEN
    RAISE EXCEPTION 'results of a % result set cannot be changed', set_status;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW."result_set_id" <> OLD."result_set_id" THEN
    RAISE EXCEPTION 'a result cannot move to another result set';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
