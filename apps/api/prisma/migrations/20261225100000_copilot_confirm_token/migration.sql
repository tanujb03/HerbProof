-- P75 (R14): the single-use confirmation token lives on the step row, server-side only.
ALTER TABLE "copilot_task_step" ADD COLUMN "confirm_token" TEXT;

-- P74 (SDD §15.10): model calls per user per day; their sum is the global daily cap.
ALTER TABLE "copilot_usage" ADD COLUMN "llm_calls" INTEGER NOT NULL DEFAULT 0;
