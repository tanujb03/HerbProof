// Open item 7 (P48): remove the deploy smoke-test accounts created during P14 from a database.
// Narrow on purpose: only these e-mail patterns, and an org is removed only if it has no other
// members and no domain data at all. Anything else is reported and left alone. Audit events stay
// (append-only); they keep the ids as history.
import type { Db } from '../../core/command/types.js';

export const SMOKE_EMAILS = {
  prefix: 'p14-deploy-check-',
  suffix: '@test.local',
  exact: 'deploy-smoke@test.local',
};

export interface SmokeReport {
  users: { id: string; email: string }[];
  orgs: { id: string; name: string }[];
  skipped: { id: string; reason: string }[];
  applied: boolean;
}

async function orgHasData(db: Db, orgId: string): Promise<boolean> {
  const counts = [
    await db.lot.count({ where: { OR: [{ holderOrgId: orgId }, { originOrgId: orgId }] } }),
    await db.site.count({ where: { orgId } }),
    await db.spec.count({ where: { orgId } }),
    await db.operation.count({ where: { orgId } }),
    await db.transfer.count({ where: { OR: [{ fromOrgId: orgId }, { toOrgId: orgId }] } }),
    await db.testOrder.count({ where: { OR: [{ requestingOrgId: orgId }, { labOrgId: orgId }] } }),
    await db.evidence.count({ where: { orgId } }),
    await db.qaReview.count({ where: { orgId } }),
    await db.passport.count({ where: { orgId } }),
    await db.partnerLink.count({ where: { OR: [{ orgAId: orgId }, { orgBId: orgId }] } }),
  ];
  return counts.some((n) => n > 0);
}

/** Find (and with `apply`, delete) the smoke accounts and their otherwise-empty orgs. */
export async function cleanupSmokeAccounts(db: Db, apply = false): Promise<SmokeReport> {
  const users = await db.user.findMany({
    where: {
      OR: [
        {
          AND: [
            { email: { startsWith: SMOKE_EMAILS.prefix } },
            { email: { endsWith: SMOKE_EMAILS.suffix } },
          ],
        },
        { email: SMOKE_EMAILS.exact },
      ],
    },
    select: { id: true, email: true, memberships: { select: { orgId: true } } },
  });
  const report: SmokeReport = { users: [], orgs: [], skipped: [], applied: apply };
  const userIds = new Set(users.map((u) => u.id));
  const orgIds = [...new Set(users.flatMap((u) => u.memberships.map((m) => m.orgId)))];
  for (const orgId of orgIds) {
    const org = await db.organization.findUniqueOrThrow({
      where: { id: orgId },
      select: { id: true, name: true, isSandbox: true },
    });
    const others = await db.membership.count({ where: { orgId, userId: { notIn: [...userIds] } } });
    if (org.isSandbox || others > 0 || (await orgHasData(db, orgId))) {
      report.skipped.push({
        id: orgId,
        reason: org.isSandbox ? 'sandbox org' : others > 0 ? 'has other members' : 'has data',
      });
    } else {
      report.orgs.push({ id: org.id, name: org.name });
    }
  }
  const skippedOrgs = new Set(report.skipped.map((s) => s.id));
  for (const u of users) {
    // A user stays if they belong to a kept org or show up anywhere in domain data.
    const inKept = u.memberships.some((m) => skippedOrgs.has(m.orgId));
    const acted =
      (await db.lot.count({ where: { declaredBy: u.id } })) +
      (await db.operation.count({ where: { performedBy: u.id } })) +
      (await db.evidence.count({ where: { uploadedBy: u.id } }));
    if (inKept || acted > 0)
      report.skipped.push({
        id: u.id,
        reason: inKept ? 'member of a kept org' : 'has domain data',
      });
    else report.users.push({ id: u.id, email: u.email });
  }
  if (!apply) return report;

  const orgList = report.orgs.map((o) => o.id);
  const userList = report.users.map((x) => x.id);
  await db.$transaction(async (tx) => {
    const tasks = (
      await tx.copilotTask.findMany({
        where: { OR: [{ userId: { in: userList } }, { orgId: { in: orgList } }] },
        select: { id: true },
      })
    ).map((t) => t.id);
    await tx.copilotTaskStep.deleteMany({ where: { taskId: { in: tasks } } });
    await tx.copilotTask.deleteMany({ where: { id: { in: tasks } } });
    await tx.copilotThread.deleteMany({
      where: { OR: [{ userId: { in: userList } }, { orgId: { in: orgList } }] },
    });
    await tx.copilotUsage.deleteMany({ where: { userId: { in: userList } } });
    await tx.notificationRead.deleteMany({
      where: { OR: [{ userId: { in: userList } }, { notification: { orgId: { in: orgList } } }] },
    });
    await tx.notification.deleteMany({ where: { orgId: { in: orgList } } });
    await tx.invite.deleteMany({
      where: { OR: [{ orgId: { in: orgList } }, { createdBy: { in: userList } }] },
    });
    await tx.membership.deleteMany({
      where: { OR: [{ orgId: { in: orgList } }, { userId: { in: userList } }] },
    });
    await tx.storageCounter.deleteMany({
      where: { scope: { in: orgList.map((id) => `ORG:${id}`) } },
    });
    await tx.organization.deleteMany({ where: { id: { in: orgList } } });
    await tx.idempotencyKey.deleteMany({ where: { userId: { in: userList } } });
    await tx.session.deleteMany({ where: { userId: { in: userList } } });
    await tx.account.deleteMany({ where: { userId: { in: userList } } });
    await tx.user.deleteMany({ where: { id: { in: userList } } });
  });
  return report;
}
