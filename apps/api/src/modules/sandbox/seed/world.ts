// Wipe and restore the shared sandbox world (SDD §14, P48): identities and reference data are
// restored directly (users, orgs, memberships, partner links, sites, demo specs); everything that
// happens in the story is replayed through the real commands (story.ts). Audit events are kept:
// the log is append-only, including for the sandbox.
import { v7 } from 'uuid';

import { orderedPair } from '../../../core/authz/policies.js';
import { prisma } from '../../../db/prisma.js';
import { ORGS, PARTNERS, SANDBOX_ORG_IDS, SITES, USERS, type OrgKey } from '../ids.js';

import { MATERIALS, seedCatalog, type MaterialKey } from './catalog.js';
import { createDemoSpec, DEMO_PARAMS } from './demoSpecs.js';
import { WORLD_AT } from './timeline.js';

export interface World {
  materials: Record<MaterialKey, string>;
  specs: {
    ashwaX: string;
    ashwaY: string;
    shatavariY: string;
    /** Manufacturer Y's powder specs for the history materials (lab volume, screens 15–16). */
    historyY: Partial<Record<MaterialKey, string>>;
  };
}

/** The fixed story test-order code (prompt P48): no real order may ever get it. */
export const STORY_TEST_ORDER = 'TO-2026-000041';

/** The history group materials that go on to Manufacturer Y's lab history (story.ts `history`). */
export const HISTORY_LAB_MATERIALS = ['giloy', 'tulsi', 'brahmi'] as const;

/**
 * Delete every row that belongs to the sandbox orgs, in foreign-key order, in one transaction.
 * `herbproof.sandbox_reset` lets the R3 triggers accept DELETEs of SIGNED sandbox results only.
 */
async function wipe(): Promise<void> {
  const S = SANDBOX_ORG_IDS;
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL herbproof.sandbox_reset = 'on'`);
      const L = `SELECT "id" FROM "lot" WHERE "holder_org_id" = ANY($1::uuid[]) OR "origin_org_id" = ANY($1::uuid[])`;
      const OPS = `SELECT "id" FROM "operation" WHERE "org_id" = ANY($1::uuid[])`;
      const ORDERS = `SELECT "id" FROM "test_order" WHERE "requesting_org_id" = ANY($1::uuid[]) OR "lab_org_id" = ANY($1::uuid[])`;
      const steps = [
        `DELETE FROM "notification_read" WHERE "notification_id" IN (SELECT "id" FROM "notification" WHERE "org_id" = ANY($1::uuid[]))`,
        `DELETE FROM "notification" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "passport" WHERE "org_id" = ANY($1::uuid[]) OR "lot_id" IN (${L})`,
        `DELETE FROM "disposition_allocation" WHERE "qa_review_id" IN (SELECT "id" FROM "qa_review" WHERE "org_id" = ANY($1::uuid[]))`,
        `DELETE FROM "qa_review" WHERE "org_id" = ANY($1::uuid[]) OR "lot_id" IN (${L})`,
        `DELETE FROM "result" WHERE "result_set_id" IN (SELECT "id" FROM "result_set" WHERE "test_order_id" IN (${ORDERS}))`,
        `DELETE FROM "result_set" WHERE "test_order_id" IN (${ORDERS})`,
        `DELETE FROM "test_order" WHERE "id" IN (${ORDERS})`,
        `DELETE FROM "investigation_flag" WHERE "lot_id" IN (${L}) OR "root_lot_id" IN (${L}) OR "raised_by_org_id" = ANY($1::uuid[])`,
        `DELETE FROM "sample" WHERE "lot_id" IN (${L}) OR "operation_id" IN (${OPS})`,
        `DELETE FROM "lineage_edge" WHERE "parent_lot_id" IN (${L}) OR "child_lot_id" IN (${L}) OR "operation_id" IN (${OPS})`,
        `DELETE FROM "operation_loss" WHERE "operation_id" IN (${OPS})`,
        `DELETE FROM "operation_input" WHERE "operation_id" IN (${OPS}) OR "lot_id" IN (${L})`,
        `DELETE FROM "operation_output" WHERE "operation_id" IN (${OPS}) OR "lot_id" IN (${L})`,
        `DELETE FROM "operation" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "transfer" WHERE "from_org_id" = ANY($1::uuid[]) OR "to_org_id" = ANY($1::uuid[]) OR "lot_id" IN (${L})`,
        `DELETE FROM "lot_amendment" WHERE "lot_id" IN (${L})`,
      ];
      for (const sql of steps) await tx.$executeRawUnsafe(sql, S);

      // Evidence: rows, their blobs, and the storage budget counters.
      const ev = await tx.evidence.findMany({
        where: { orgId: { in: S } },
        select: { storageKey: true, sizeBytes: true },
      });
      const bytes = ev.reduce((sum, e) => sum + BigInt(e.sizeBytes), 0n);
      await tx.evidence.deleteMany({ where: { orgId: { in: S } } });
      await tx.evidenceBlob.deleteMany({
        where: { storageKey: { in: ev.map((e) => e.storageKey) } },
      });
      await tx.$executeRawUnsafe(
        `UPDATE "storage_counter" SET "bytes" = 0 WHERE "scope" = 'SANDBOX'`,
      );
      await tx.$executeRawUnsafe(
        `UPDATE "storage_counter" SET "bytes" = GREATEST("bytes" - $1::bigint, 0) WHERE "scope" = 'GLOBAL'`,
        bytes,
      );

      for (const sql of [
        `DELETE FROM "lot" WHERE "holder_org_id" = ANY($1::uuid[]) OR "origin_org_id" = ANY($1::uuid[])`,
        `DELETE FROM "spec_parameter" WHERE "spec_version_id" IN (SELECT v."id" FROM "spec_version" v JOIN "spec" s ON s."id" = v."spec_id" WHERE s."org_id" = ANY($1::uuid[]))`,
        `DELETE FROM "spec_version" WHERE "spec_id" IN (SELECT "id" FROM "spec" WHERE "org_id" = ANY($1::uuid[]))`,
        `DELETE FROM "spec" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "site" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "invite" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "membership" WHERE "org_id" = ANY($1::uuid[])`,
        `DELETE FROM "partner_link" WHERE "org_a_id" = ANY($1::uuid[]) OR "org_b_id" = ANY($1::uuid[])`,
      ]) {
        await tx.$executeRawUnsafe(sql, S);
      }
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

/** Reference rows carry the world's time in their ids too (uuidv7). */
const uuidv7 = () => v7({ msecs: WORLD_AT.getTime() });

/** Users, orgs, memberships, partner links, sites, catalog and demo specs. */
async function restoreIdentities(): Promise<World> {
  const materials = await seedCatalog(prisma);
  return prisma.$transaction(
    async (tx) => {
      // The reference data predates the story (WORLD_AT): DB defaults (app_now()) read this.
      await tx.$executeRaw`SELECT set_config('herbproof.now', ${WORLD_AT.toISOString()}, true)`;
      for (const u of Object.values(USERS)) {
        await tx.user.upsert({
          where: { id: u.id },
          update: { name: u.name, email: u.email },
          create: {
            id: u.id,
            name: u.name,
            email: u.email,
            emailVerified: true,
            createdAt: WORLD_AT,
          },
        });
      }
      const founder: Record<OrgKey, string> = {
        colA: USERS.asha.id,
        colB: USERS.asha.id,
        colC: USERS.asha.id,
        agg: USERS.joseph.id,
        shree: USERS.iyer.id,
        mx: USERS.meera.id,
        my: USERS.farah.id,
      };
      for (const [key, o] of Object.entries(ORGS) as [OrgKey, (typeof ORGS)[OrgKey]][]) {
        const data = {
          slug: o.slug,
          name: o.name,
          kinds: [...o.kinds],
          district: o.district,
          state: o.state,
          isSandbox: true,
        };
        await tx.organization.upsert({
          where: { id: o.id },
          update: data,
          create: { id: o.id, ...data, createdBy: founder[key] },
        });
      }
      for (const u of Object.values(USERS)) {
        for (const [org, roles] of u.memberships) {
          await tx.membership.create({
            data: { id: uuidv7(), orgId: ORGS[org].id, userId: u.id, roles: [...roles] },
          });
        }
      }
      for (const [x, y] of PARTNERS) {
        const [orgAId, orgBId] = orderedPair(ORGS[x].id, ORGS[y].id);
        await tx.partnerLink.create({
          data: {
            id: uuidv7(),
            orgAId,
            orgBId,
            status: 'ACTIVE',
            requestedByOrg: ORGS[x].id,
            decidedAt: WORLD_AT,
          },
        });
      }
      for (const s of Object.values(SITES)) {
        await tx.site.create({
          data: {
            id: s.id,
            orgId: ORGS[s.org].id,
            name: s.name,
            type: s.type,
            district: s.district,
            state: s.state,
            publicPrecision: 'DISTRICT',
          },
        });
      }
      // The story's fixed order code must never be handed to a real org: keep the counter past it.
      const clash = await tx.testOrder.findFirst({
        where: { code: STORY_TEST_ORDER, requestingOrg: { isSandbox: false } },
        select: { id: true },
      });
      if (clash)
        throw new Error(
          `${STORY_TEST_ORDER} belongs to a real organisation; the story code must change.`,
        );
      await tx.$executeRawUnsafe(
        `INSERT INTO "code_counter" ("prefix", "year", "value") VALUES ('TO', 2026, 41)
         ON CONFLICT ("prefix", "year") DO UPDATE SET "value" = GREATEST("code_counter"."value", 41)`,
      );
      const spec = (
        orgId: string,
        approvedBy: string,
        materialId: string,
        name: string,
        params = DEMO_PARAMS,
      ) => createDemoSpec(tx, { orgId, materialId, name, approvedBy, params });
      return {
        materials,
        specs: {
          ashwaX: await spec(
            ORGS.mx.id,
            USERS.meera.id,
            materials.ashwagandha,
            'Ashwagandha root powder',
          ),
          ashwaY: await spec(
            ORGS.my.id,
            USERS.farah.id,
            materials.ashwagandha,
            'Ashwagandha root powder',
          ),
          shatavariY: await spec(
            ORGS.my.id,
            USERS.farah.id,
            materials.shatavari,
            'Shatavari root powder',
            DEMO_PARAMS.filter((p) => p.code !== 'WITHANOLIDES'),
          ),
          historyY: await (async () => {
            // One at a time: an interactive transaction runs one query at a time anyway.
            const out: Partial<Record<MaterialKey, string>> = {};
            for (const k of HISTORY_LAB_MATERIALS) {
              const name = MATERIALS.find((m) => m.key === k)?.commonNames[0] ?? k;
              out[k] = await spec(
                ORGS.my.id,
                USERS.farah.id,
                materials[k],
                `${name} powder`,
                DEMO_PARAMS.filter((p) => p.code !== 'WITHANOLIDES'),
              );
            }
            return out;
          })(),
        },
      };
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
}

/** Wipe everything of the sandbox orgs and restore its identities and reference data. */
export async function resetWorld(): Promise<World> {
  await wipe();
  return restoreIdentities();
}
