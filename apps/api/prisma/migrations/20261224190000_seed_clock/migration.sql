-- Seed clock (chapter 09c). Column defaults read app_now(): the server time, unless the command's
-- transaction set `herbproof.now` (set_config(..., true), transaction-local). Only the command
-- runner sets it, and only for the sandbox seed (RunOptions.at, via SYSTEM in a sandbox org).
CREATE FUNCTION app_now() RETURNS timestamptz
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT COALESCE(NULLIF(current_setting('herbproof.now', true), '')::timestamptz, now()) $$;

-- lot.updated_at was Prisma's client-side @updatedAt; a trigger keeps it on the same clock.
CREATE FUNCTION lot_touch_updated_at() RETURNS trigger
  LANGUAGE plpgsql
  AS $$ BEGIN NEW.updated_at := app_now(); RETURN NEW; END $$;

CREATE TRIGGER lot_touch_updated_at BEFORE UPDATE ON "lot"
  FOR EACH ROW EXECUTE FUNCTION lot_touch_updated_at();

-- AlterTable
ALTER TABLE "audit_event" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "copilot_task" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "copilot_thread" ALTER COLUMN "created_at" SET DEFAULT app_now(),
ALTER COLUMN "last_message_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "evidence" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "evidence_blob" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "idempotency_key" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "investigation_flag" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "lot" ALTER COLUMN "created_at" SET DEFAULT app_now(),
ALTER COLUMN "updated_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "lot_amendment" ALTER COLUMN "amended_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "material" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "membership" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "notification" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "notification_read" ALTER COLUMN "read_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "operation" ALTER COLUMN "performed_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "organization" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "partner_link" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "passport" ALTER COLUMN "published_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "sample" ALTER COLUMN "taken_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "spec" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "story_runs" ALTER COLUMN "created_at" SET DEFAULT app_now();

-- AlterTable
ALTER TABLE "transfer" ALTER COLUMN "dispatched_at" SET DEFAULT app_now();

