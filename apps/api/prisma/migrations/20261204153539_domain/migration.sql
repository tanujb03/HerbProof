-- CreateEnum
CREATE TYPE "OrgKind" AS ENUM ('COLLECTOR', 'PROCESSOR', 'LAB', 'MANUFACTURER');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ORG_ADMIN', 'COLLECTOR', 'PROCESSOR', 'LAB_TECH', 'LAB_SIGNATORY', 'QA_MANAGER');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PartnerLinkStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');

-- CreateEnum
CREATE TYPE "LotStatus" AS ENUM ('DRAFT', 'ACTIVE', 'IN_TRANSIT', 'DEPLETED', 'QUARANTINED', 'REJECTED');

-- CreateEnum
CREATE TYPE "OriginType" AS ENUM ('SOURCE', 'DERIVED');

-- CreateEnum
CREATE TYPE "Form" AS ENUM ('FRESH', 'DRIED_WHOLE', 'CUT', 'POWDER', 'OTHER');

-- CreateEnum
CREATE TYPE "PlantPart" AS ENUM ('ROOT', 'RHIZOME', 'LEAF', 'BARK', 'STEM', 'FLOWER', 'FRUIT', 'SEED', 'WHOLE_PLANT', 'OTHER');

-- CreateEnum
CREATE TYPE "OperationType" AS ENUM ('CREATE', 'MERGE', 'SPLIT', 'PROCESS', 'SAMPLE', 'RECEIVE', 'DISPOSE');

-- CreateEnum
CREATE TYPE "ProcessStep" AS ENUM ('CLEAN', 'SORT', 'DRY', 'CUT', 'GRIND', 'SIEVE', 'BLEND', 'PACK');

-- CreateEnum
CREATE TYPE "LossCategory" AS ENUM ('MOISTURE', 'FOREIGN_MATTER', 'DUST', 'SPILLAGE', 'TRANSIT_DAMAGE', 'TRANSIT_SHORTAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('DISPATCHED', 'RECEIVED', 'RECEIVED_WITH_DISCREPANCY', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SampleStatus" AS ENUM ('CREATED', 'SENT', 'RECEIVED', 'REJECTED', 'CONSUMED');

-- CreateEnum
CREATE TYPE "TestOrderStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'SUBMITTED', 'SIGNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResultSetStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'RETURNED', 'SIGNED', 'SUPERSEDED');

-- CreateEnum
CREATE TYPE "QaReviewStatus" AS ENUM ('OPEN', 'DECIDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DispositionKind" AS ENUM ('ACCEPT', 'QUARANTINE', 'REJECT');

-- CreateEnum
CREATE TYPE "SpecVersionStatus" AS ENUM ('DRAFT', 'APPROVED', 'RETIRED');

-- CreateEnum
CREATE TYPE "LimitType" AS ENUM ('MAX', 'MIN', 'RANGE', 'REPORT_ONLY');

-- CreateEnum
CREATE TYPE "Requirement" AS ENUM ('REQUIRED', 'OPTIONAL');

-- CreateEnum
CREATE TYPE "FlagStatus" AS ENUM ('OPEN', 'CLEARED');

-- CreateEnum
CREATE TYPE "Via" AS ENUM ('UI', 'COPILOT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "CopilotTaskStatus" AS ENUM ('PLANNED', 'RUNNING', 'WAITING_CONFIRM', 'DONE', 'PARTIAL', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CopilotStepStatus" AS ENUM ('PENDING', 'AWAITING_CONFIRM', 'CONFIRMED', 'DONE', 'FAILED', 'CANCELLED', 'PREPARED');

-- CreateEnum
CREATE TYPE "EvidenceLink" AS ENUM ('LOT', 'TRANSFER', 'SAMPLE', 'TEST_ORDER', 'RESULT_SET', 'QA_REVIEW', 'SITE');

-- CreateEnum
CREATE TYPE "SiteType" AS ENUM ('CULTIVATED', 'WILD');

-- CreateEnum
CREATE TYPE "PublicPrecision" AS ENUM ('DISTRICT', 'STATE');

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "voice_enabled" BOOLEAN NOT NULL DEFAULT true,
    "theme" TEXT NOT NULL DEFAULT 'system',
    "tour_step" INTEGER,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" UUID NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" UUID NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMPTZ(6),
    "refresh_token_expires_at" TIMESTAMPTZ(6),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" UUID NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kinds" "OrgKind"[],
    "district" TEXT,
    "state" TEXT,
    "is_sandbox" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "roles" "Role"[],
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invite" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "roles" "Role"[],
    "email" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_by" UUID NOT NULL,
    "accepted_by" UUID,
    "accepted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partner_link" (
    "id" UUID NOT NULL,
    "org_a_id" UUID NOT NULL,
    "org_b_id" UUID NOT NULL,
    "status" "PartnerLinkStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_org" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ(6),

    CONSTRAINT "partner_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "material" (
    "id" UUID NOT NULL,
    "botanical_name" TEXT NOT NULL,
    "common_names" TEXT[],
    "regional_names" JSONB NOT NULL DEFAULT '{}',
    "plant_part" "PlantPart" NOT NULL,
    "created_by_org" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spec" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "material_id" UUID NOT NULL,
    "form" "Form" NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spec_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spec_version" (
    "id" UUID NOT NULL,
    "spec_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "SpecVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "source_ref" TEXT,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "notes" TEXT,
    "row_version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "spec_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spec_parameter" (
    "id" UUID NOT NULL,
    "spec_version_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "limit_type" "LimitType" NOT NULL,
    "min" DECIMAL(24,8),
    "max" DECIMAL(24,8),
    "requirement" "Requirement" NOT NULL,
    "display_order" INTEGER NOT NULL,

    CONSTRAINT "spec_parameter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SiteType" NOT NULL,
    "district" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "lat" DECIMAL(9,6),
    "lng" DECIMAL(9,6),
    "public_precision" "PublicPrecision" NOT NULL DEFAULT 'DISTRICT',

    CONSTRAINT "site_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "holder_org_id" UUID NOT NULL,
    "origin_org_id" UUID NOT NULL,
    "material_id" UUID NOT NULL,
    "form" "Form" NOT NULL,
    "qty_g" BIGINT NOT NULL,
    "initial_qty_g" BIGINT NOT NULL,
    "status" "LotStatus" NOT NULL DEFAULT 'DRAFT',
    "recalled_at" TIMESTAMPTZ(6),
    "origin_type" "OriginType" NOT NULL,
    "site_id" UUID,
    "harvest_date" DATE,
    "declared_by" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ(6),
    "row_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "investigation_flag" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "raised_by_org_id" UUID NOT NULL,
    "raised_by_user_id" UUID NOT NULL,
    "root_lot_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "FlagStatus" NOT NULL DEFAULT 'OPEN',
    "cleared_by_org_id" UUID,
    "cleared_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "investigation_flag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lot_amendment" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "field" TEXT NOT NULL,
    "old_value" JSONB,
    "new_value" JSONB,
    "reason" TEXT NOT NULL,
    "amended_by" UUID NOT NULL,
    "amended_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lot_amendment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "type" "OperationType" NOT NULL,
    "org_id" UUID NOT NULL,
    "performed_by" UUID NOT NULL,
    "performed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "process_steps" "ProcessStep"[] DEFAULT ARRAY[]::"ProcessStep"[],
    "params" JSONB,
    "notes" TEXT,

    CONSTRAINT "operation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation_input" (
    "operation_id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "qty_g" BIGINT NOT NULL,

    CONSTRAINT "operation_input_pkey" PRIMARY KEY ("operation_id","lot_id")
);

-- CreateTable
CREATE TABLE "operation_output" (
    "operation_id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "qty_g" BIGINT NOT NULL,

    CONSTRAINT "operation_output_pkey" PRIMARY KEY ("operation_id","lot_id")
);

-- CreateTable
CREATE TABLE "operation_loss" (
    "id" UUID NOT NULL,
    "operation_id" UUID NOT NULL,
    "category" "LossCategory" NOT NULL,
    "qty_g" BIGINT NOT NULL,
    "note" TEXT,

    CONSTRAINT "operation_loss_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lineage_edge" (
    "parent_lot_id" UUID NOT NULL,
    "child_lot_id" UUID NOT NULL,
    "operation_id" UUID NOT NULL,
    "qty_g" BIGINT NOT NULL,

    CONSTRAINT "lineage_edge_pkey" PRIMARY KEY ("parent_lot_id","child_lot_id","operation_id")
);

-- CreateTable
CREATE TABLE "transfer" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "lot_id" UUID NOT NULL,
    "from_org_id" UUID NOT NULL,
    "to_org_id" UUID NOT NULL,
    "dispatched_g" BIGINT NOT NULL,
    "received_g" BIGINT,
    "damaged_g" BIGINT,
    "shortage_g" BIGINT,
    "status" "TransferStatus" NOT NULL DEFAULT 'DISPATCHED',
    "carrier_ref" TEXT,
    "condition_note" TEXT,
    "dispatched_by" UUID NOT NULL,
    "dispatched_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by" UUID,
    "received_at" TIMESTAMPTZ(6),

    CONSTRAINT "transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sample" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "lot_id" UUID NOT NULL,
    "qty_g" BIGINT NOT NULL,
    "operation_id" UUID NOT NULL,
    "taken_by" UUID NOT NULL,
    "taken_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seal_id" TEXT,
    "status" "SampleStatus" NOT NULL DEFAULT 'CREATED',

    CONSTRAINT "sample_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_order" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "sample_id" UUID NOT NULL,
    "requesting_org_id" UUID NOT NULL,
    "lab_org_id" UUID NOT NULL,
    "spec_version_id" UUID NOT NULL,
    "status" "TestOrderStatus" NOT NULL DEFAULT 'REQUESTED',
    "requested_by" UUID NOT NULL,
    "decided_by" UUID,
    "reject_reason" TEXT,
    "parent_test_order_id" UUID,
    "retest_reason" TEXT,

    CONSTRAINT "test_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result_set" (
    "id" UUID NOT NULL,
    "test_order_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "ResultSetStatus" NOT NULL DEFAULT 'DRAFT',
    "entered_by" UUID NOT NULL,
    "submitted_by" UUID,
    "submitted_at" TIMESTAMPTZ(6),
    "signed_by" UUID,
    "signed_at" TIMESTAMPTZ(6),
    "return_reason" TEXT,
    "amends_result_set_id" UUID,
    "amendment_reason" TEXT,
    "coa_evidence_id" UUID,
    "row_version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "result_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result" (
    "id" UUID NOT NULL,
    "result_set_id" UUID NOT NULL,
    "parameter_id" UUID NOT NULL,
    "value_num" DECIMAL(24,8),
    "value_text" TEXT,
    "unit" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "lod" DECIMAL(24,8),
    "loq" DECIMAL(24,8),
    "not_tested" BOOLEAN NOT NULL DEFAULT false,
    "remark" TEXT,

    CONSTRAINT "result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_review" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "lot_id" UUID NOT NULL,
    "transfer_id" UUID,
    "org_id" UUID NOT NULL,
    "qty_under_review_g" BIGINT NOT NULL,
    "spec_version_id" UUID NOT NULL,
    "status" "QaReviewStatus" NOT NULL DEFAULT 'OPEN',
    "opened_by" UUID NOT NULL,
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "decision_reason" TEXT,
    "evaluation_snapshot" JSONB,
    "dossier_snapshot_hash" TEXT,
    "row_version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "qa_review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disposition_allocation" (
    "id" UUID NOT NULL,
    "qa_review_id" UUID NOT NULL,
    "kind" "DispositionKind" NOT NULL,
    "qty_g" BIGINT NOT NULL,
    "child_lot_id" UUID NOT NULL,

    CONSTRAINT "disposition_allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "passport" (
    "id" UUID NOT NULL,
    "lot_id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "published_by" UUID NOT NULL,
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "passport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "linked_type" "EvidenceLink" NOT NULL,
    "linked_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersedes_id" UUID,

    CONSTRAINT "evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_blob" (
    "storage_key" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_blob_pkey" PRIMARY KEY ("storage_key")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "user_id" UUID,
    "role_target" "Role",
    "type" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "read_at" TIMESTAMPTZ(6),

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_read" (
    "notification_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_read_pkey" PRIMARY KEY ("notification_id","user_id")
);

-- CreateTable
CREATE TABLE "audit_event" (
    "id" BIGSERIAL NOT NULL,
    "org_id" UUID,
    "actor_user_id" UUID,
    "command" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "via" "Via" NOT NULL,
    "copilot_task_id" UUID,
    "request_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_key" (
    "user_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "command" TEXT NOT NULL,
    "request_hash" TEXT NOT NULL,
    "response" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_key_pkey" PRIMARY KEY ("user_id","key")
);

-- CreateTable
CREATE TABLE "copilot_thread" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_message_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "copilot_thread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "copilot_task" (
    "id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "summary" TEXT NOT NULL,
    "status" "CopilotTaskStatus" NOT NULL DEFAULT 'PLANNED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "copilot_task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "copilot_task_step" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "idx" INTEGER NOT NULL,
    "command" TEXT NOT NULL,
    "input" JSONB NOT NULL,
    "preview" JSONB,
    "status" "CopilotStepStatus" NOT NULL DEFAULT 'PENDING',
    "receipt" JSONB,
    "error" JSONB,
    "audit_event_id" BIGINT,

    CONSTRAINT "copilot_task_step_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "copilot_usage" (
    "user_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "tokens_in" INTEGER NOT NULL DEFAULT 0,
    "tokens_out" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "copilot_usage_pkey" PRIMARY KEY ("user_id","day")
);

-- CreateTable
CREATE TABLE "story_runs" (
    "id" UUID NOT NULL,
    "initials" CHAR(3) NOT NULL,
    "ms" INTEGER NOT NULL,
    "day" DATE NOT NULL,
    "ip_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "story_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_counters" (
    "key" TEXT NOT NULL,
    "value" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "site_counters_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_user_id_idx" ON "session"("user_id");

-- CreateIndex
CREATE INDEX "account_user_id_idx" ON "account"("user_id");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "organization_slug_key" ON "organization"("slug");

-- CreateIndex
CREATE INDEX "membership_user_id_idx" ON "membership"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "membership_org_id_user_id_key" ON "membership"("org_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invite_token_hash_key" ON "invite"("token_hash");

-- CreateIndex
CREATE INDEX "invite_org_id_idx" ON "invite"("org_id");

-- CreateIndex
CREATE INDEX "partner_link_org_b_id_idx" ON "partner_link"("org_b_id");

-- CreateIndex
CREATE UNIQUE INDEX "partner_link_org_a_id_org_b_id_key" ON "partner_link"("org_a_id", "org_b_id");

-- CreateIndex
CREATE UNIQUE INDEX "material_botanical_name_plant_part_key" ON "material"("botanical_name", "plant_part");

-- CreateIndex
CREATE INDEX "spec_org_id_idx" ON "spec"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "spec_version_spec_id_version_key" ON "spec_version"("spec_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "spec_parameter_spec_version_id_code_key" ON "spec_parameter"("spec_version_id", "code");

-- CreateIndex
CREATE INDEX "site_org_id_idx" ON "site"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "lot_code_key" ON "lot"("code");

-- CreateIndex
CREATE INDEX "lot_holder_org_id_status_idx" ON "lot"("holder_org_id", "status");

-- CreateIndex
CREATE INDEX "lot_material_id_idx" ON "lot"("material_id");

-- CreateIndex
CREATE INDEX "lot_amendment_lot_id_idx" ON "lot_amendment"("lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "operation_code_key" ON "operation"("code");

-- CreateIndex
CREATE INDEX "operation_org_id_performed_at_idx" ON "operation"("org_id", "performed_at");

-- CreateIndex
CREATE INDEX "operation_input_lot_id_idx" ON "operation_input"("lot_id");

-- CreateIndex
CREATE INDEX "operation_output_lot_id_idx" ON "operation_output"("lot_id");

-- CreateIndex
CREATE INDEX "operation_loss_operation_id_idx" ON "operation_loss"("operation_id");

-- CreateIndex
CREATE INDEX "lineage_edge_child_lot_id_idx" ON "lineage_edge"("child_lot_id");

-- CreateIndex
CREATE INDEX "lineage_edge_parent_lot_id_idx" ON "lineage_edge"("parent_lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_code_key" ON "transfer"("code");

-- CreateIndex
CREATE INDEX "transfer_lot_id_idx" ON "transfer"("lot_id");

-- CreateIndex
CREATE INDEX "transfer_from_org_id_status_idx" ON "transfer"("from_org_id", "status");

-- CreateIndex
CREATE INDEX "transfer_to_org_id_status_idx" ON "transfer"("to_org_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sample_code_key" ON "sample"("code");

-- CreateIndex
CREATE INDEX "sample_lot_id_idx" ON "sample"("lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_order_code_key" ON "test_order"("code");

-- CreateIndex
CREATE INDEX "test_order_lab_org_id_status_idx" ON "test_order"("lab_org_id", "status");

-- CreateIndex
CREATE INDEX "test_order_requesting_org_id_status_idx" ON "test_order"("requesting_org_id", "status");

-- CreateIndex
CREATE INDEX "test_order_sample_id_idx" ON "test_order"("sample_id");

-- CreateIndex
CREATE UNIQUE INDEX "result_set_test_order_id_version_key" ON "result_set"("test_order_id", "version");

-- CreateIndex
CREATE UNIQUE INDEX "result_result_set_id_parameter_id_key" ON "result"("result_set_id", "parameter_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_review_code_key" ON "qa_review"("code");

-- CreateIndex
CREATE INDEX "qa_review_org_id_status_idx" ON "qa_review"("org_id", "status");

-- CreateIndex
CREATE INDEX "qa_review_lot_id_idx" ON "qa_review"("lot_id");

-- CreateIndex
CREATE INDEX "disposition_allocation_qa_review_id_idx" ON "disposition_allocation"("qa_review_id");

-- CreateIndex
CREATE UNIQUE INDEX "passport_lot_id_key" ON "passport"("lot_id");

-- CreateIndex
CREATE UNIQUE INDEX "passport_slug_key" ON "passport"("slug");

-- CreateIndex
CREATE INDEX "evidence_linked_type_linked_id_idx" ON "evidence"("linked_type", "linked_id");

-- CreateIndex
CREATE INDEX "evidence_org_id_idx" ON "evidence"("org_id");

-- CreateIndex
CREATE INDEX "notification_org_id_created_at_idx" ON "notification"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "notification_user_id_created_at_idx" ON "notification"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_event_org_id_created_at_idx" ON "audit_event"("org_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_event_entity_type_entity_id_idx" ON "audit_event"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "idempotency_key_created_at_idx" ON "idempotency_key"("created_at");

-- CreateIndex
CREATE INDEX "copilot_thread_user_id_last_message_at_idx" ON "copilot_thread"("user_id", "last_message_at");

-- CreateIndex
CREATE INDEX "copilot_task_user_id_created_at_idx" ON "copilot_task"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "copilot_task_step_task_id_idx_key" ON "copilot_task_step"("task_id", "idx");

-- CreateIndex
CREATE INDEX "story_runs_day_ms_idx" ON "story_runs"("day", "ms");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization" ADD CONSTRAINT "organization_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invite" ADD CONSTRAINT "invite_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invite" ADD CONSTRAINT "invite_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invite" ADD CONSTRAINT "invite_accepted_by_fkey" FOREIGN KEY ("accepted_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_link" ADD CONSTRAINT "partner_link_org_a_id_fkey" FOREIGN KEY ("org_a_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_link" ADD CONSTRAINT "partner_link_org_b_id_fkey" FOREIGN KEY ("org_b_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_link" ADD CONSTRAINT "partner_link_requested_by_org_fkey" FOREIGN KEY ("requested_by_org") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material" ADD CONSTRAINT "material_created_by_org_fkey" FOREIGN KEY ("created_by_org") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spec" ADD CONSTRAINT "spec_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spec" ADD CONSTRAINT "spec_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spec_version" ADD CONSTRAINT "spec_version_spec_id_fkey" FOREIGN KEY ("spec_id") REFERENCES "spec"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spec_version" ADD CONSTRAINT "spec_version_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spec_parameter" ADD CONSTRAINT "spec_parameter_spec_version_id_fkey" FOREIGN KEY ("spec_version_id") REFERENCES "spec_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site" ADD CONSTRAINT "site_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot" ADD CONSTRAINT "lot_holder_org_id_fkey" FOREIGN KEY ("holder_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot" ADD CONSTRAINT "lot_origin_org_id_fkey" FOREIGN KEY ("origin_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot" ADD CONSTRAINT "lot_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot" ADD CONSTRAINT "lot_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "site"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot" ADD CONSTRAINT "lot_declared_by_fkey" FOREIGN KEY ("declared_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigation_flag" ADD CONSTRAINT "investigation_flag_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigation_flag" ADD CONSTRAINT "investigation_flag_root_lot_id_fkey" FOREIGN KEY ("root_lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigation_flag" ADD CONSTRAINT "investigation_flag_raised_by_org_id_fkey" FOREIGN KEY ("raised_by_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigation_flag" ADD CONSTRAINT "investigation_flag_raised_by_user_id_fkey" FOREIGN KEY ("raised_by_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "investigation_flag" ADD CONSTRAINT "investigation_flag_cleared_by_org_id_fkey" FOREIGN KEY ("cleared_by_org_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_amendment" ADD CONSTRAINT "lot_amendment_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lot_amendment" ADD CONSTRAINT "lot_amendment_amended_by_fkey" FOREIGN KEY ("amended_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation" ADD CONSTRAINT "operation_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation" ADD CONSTRAINT "operation_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_input" ADD CONSTRAINT "operation_input_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_input" ADD CONSTRAINT "operation_input_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_output" ADD CONSTRAINT "operation_output_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_output" ADD CONSTRAINT "operation_output_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_loss" ADD CONSTRAINT "operation_loss_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lineage_edge" ADD CONSTRAINT "lineage_edge_parent_lot_id_fkey" FOREIGN KEY ("parent_lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lineage_edge" ADD CONSTRAINT "lineage_edge_child_lot_id_fkey" FOREIGN KEY ("child_lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lineage_edge" ADD CONSTRAINT "lineage_edge_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_from_org_id_fkey" FOREIGN KEY ("from_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_to_org_id_fkey" FOREIGN KEY ("to_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_dispatched_by_fkey" FOREIGN KEY ("dispatched_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample" ADD CONSTRAINT "sample_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample" ADD CONSTRAINT "sample_operation_id_fkey" FOREIGN KEY ("operation_id") REFERENCES "operation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sample" ADD CONSTRAINT "sample_taken_by_fkey" FOREIGN KEY ("taken_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_sample_id_fkey" FOREIGN KEY ("sample_id") REFERENCES "sample"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_requesting_org_id_fkey" FOREIGN KEY ("requesting_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_lab_org_id_fkey" FOREIGN KEY ("lab_org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_spec_version_id_fkey" FOREIGN KEY ("spec_version_id") REFERENCES "spec_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_order" ADD CONSTRAINT "test_order_parent_test_order_id_fkey" FOREIGN KEY ("parent_test_order_id") REFERENCES "test_order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_test_order_id_fkey" FOREIGN KEY ("test_order_id") REFERENCES "test_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_signed_by_fkey" FOREIGN KEY ("signed_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_amends_result_set_id_fkey" FOREIGN KEY ("amends_result_set_id") REFERENCES "result_set"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_set" ADD CONSTRAINT "result_set_coa_evidence_id_fkey" FOREIGN KEY ("coa_evidence_id") REFERENCES "evidence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_result_set_id_fkey" FOREIGN KEY ("result_set_id") REFERENCES "result_set"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result" ADD CONSTRAINT "result_parameter_id_fkey" FOREIGN KEY ("parameter_id") REFERENCES "spec_parameter"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "transfer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_spec_version_id_fkey" FOREIGN KEY ("spec_version_id") REFERENCES "spec_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_opened_by_fkey" FOREIGN KEY ("opened_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposition_allocation" ADD CONSTRAINT "disposition_allocation_qa_review_id_fkey" FOREIGN KEY ("qa_review_id") REFERENCES "qa_review"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disposition_allocation" ADD CONSTRAINT "disposition_allocation_child_lot_id_fkey" FOREIGN KEY ("child_lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passport" ADD CONSTRAINT "passport_lot_id_fkey" FOREIGN KEY ("lot_id") REFERENCES "lot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "passport" ADD CONSTRAINT "passport_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_supersedes_id_fkey" FOREIGN KEY ("supersedes_id") REFERENCES "evidence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_read" ADD CONSTRAINT "notification_read_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_read" ADD CONSTRAINT "notification_read_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_key" ADD CONSTRAINT "idempotency_key_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_thread" ADD CONSTRAINT "copilot_thread_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_thread" ADD CONSTRAINT "copilot_thread_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_task" ADD CONSTRAINT "copilot_task_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "copilot_thread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_task" ADD CONSTRAINT "copilot_task_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_task" ADD CONSTRAINT "copilot_task_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_task_step" ADD CONSTRAINT "copilot_task_step_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "copilot_task"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "copilot_usage" ADD CONSTRAINT "copilot_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ═══════════════════════════════════════════════════════════════════════
-- Hand-written guards (SDD §9, §10, R3, R7). Added with --create-only.
-- ═══════════════════════════════════════════════════════════════════════

-- Quantities are non-negative integer grams (SDD §9.1).
ALTER TABLE "lot" ADD CONSTRAINT "lot_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "lot" ADD CONSTRAINT "lot_initial_qty_g_nonneg" CHECK ("initial_qty_g" >= 0);
ALTER TABLE "operation_input" ADD CONSTRAINT "operation_input_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "operation_output" ADD CONSTRAINT "operation_output_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "operation_loss" ADD CONSTRAINT "operation_loss_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "lineage_edge" ADD CONSTRAINT "lineage_edge_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_dispatched_g_nonneg" CHECK ("dispatched_g" >= 0);
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_received_g_nonneg" CHECK ("received_g" >= 0);
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_damaged_g_nonneg" CHECK ("damaged_g" >= 0);
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_shortage_g_nonneg" CHECK ("shortage_g" >= 0);
ALTER TABLE "sample" ADD CONSTRAINT "sample_qty_g_nonneg" CHECK ("qty_g" >= 0);
ALTER TABLE "qa_review" ADD CONSTRAINT "qa_review_qty_under_review_g_nonneg" CHECK ("qty_under_review_g" >= 0);
ALTER TABLE "disposition_allocation" ADD CONSTRAINT "disposition_allocation_qty_g_nonneg" CHECK ("qty_g" >= 0);

-- One row per unordered org pair.
ALTER TABLE "partner_link" ADD CONSTRAINT "partner_link_ordered_pair" CHECK ("org_a_id" < "org_b_id");

-- Closed value sets kept as text for Better Auth's additional fields.
ALTER TABLE "user" ADD CONSTRAINT "user_locale_valid" CHECK ("locale" IN ('en', 'hi', 'mr'));
ALTER TABLE "user" ADD CONSTRAINT "user_theme_valid" CHECK ("theme" IN ('light', 'dark', 'system'));
ALTER TABLE "copilot_thread" ADD CONSTRAINT "copilot_thread_locale_valid" CHECK ("locale" IN ('en', 'hi', 'mr'));

-- At most one APPROVED version per spec.
CREATE UNIQUE INDEX "spec_one_approved" ON "spec_version" ("spec_id") WHERE "status" = 'APPROVED';

-- Fast "is this lot under investigation?" lookups.
CREATE INDEX "investigation_flag_open_lot_idx" ON "investigation_flag" ("lot_id") WHERE "status" = 'OPEN';

-- R7: audit_event is append-only.
CREATE FUNCTION audit_event_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_event is append-only' USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER audit_event_no_update_delete
  BEFORE UPDATE OR DELETE ON "audit_event"
  FOR EACH ROW EXECUTE FUNCTION audit_event_append_only();

-- R3: a SIGNED result set never changes in place, except SIGNED → SUPERSEDED with every
-- other column unchanged (row_version may bump). SUPERSEDED is terminal. Neither can be deleted.
CREATE FUNCTION result_set_immutable_when_signed() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" IN ('SIGNED', 'SUPERSEDED') THEN
      RAISE EXCEPTION 'result_set % is % and cannot be deleted', OLD."id", OLD."status"
        USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD."status" = 'SUPERSEDED' THEN
    RAISE EXCEPTION 'result_set % is SUPERSEDED and immutable', OLD."id"
      USING ERRCODE = 'restrict_violation';
  END IF;

  IF OLD."status" = 'SIGNED' THEN
    IF NEW."status" = 'SUPERSEDED'
       AND (to_jsonb(NEW) - 'status' - 'row_version') = (to_jsonb(OLD) - 'status' - 'row_version') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'result_set % is SIGNED and immutable (only SIGNED -> SUPERSEDED is allowed)', OLD."id"
      USING ERRCODE = 'restrict_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER result_set_signed_guard
  BEFORE UPDATE OR DELETE ON "result_set"
  FOR EACH ROW EXECUTE FUNCTION result_set_immutable_when_signed();

-- R3: the results of a SIGNED or SUPERSEDED result set are frozen with it.
CREATE FUNCTION result_frozen_when_set_signed() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  set_status "ResultSetStatus";
BEGIN
  SELECT "status" INTO set_status FROM "result_set"
  WHERE "id" = (CASE WHEN TG_OP = 'INSERT' THEN NEW."result_set_id" ELSE OLD."result_set_id" END);

  IF set_status IN ('SIGNED', 'SUPERSEDED') THEN
    RAISE EXCEPTION 'results of a % result set cannot be changed', set_status
      USING ERRCODE = 'restrict_violation';
  END IF;

  IF TG_OP = 'UPDATE' AND NEW."result_set_id" <> OLD."result_set_id" THEN
    RAISE EXCEPTION 'a result cannot move to another result set' USING ERRCODE = 'restrict_violation';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

CREATE TRIGGER result_signed_guard
  BEFORE INSERT OR UPDATE OR DELETE ON "result"
  FOR EACH ROW EXECUTE FUNCTION result_frozen_when_set_signed();
