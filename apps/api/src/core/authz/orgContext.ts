// X-Org-Id → ACTIVE membership → roles (SDD §6.3 step 2, §14).
import { z } from 'zod';

import { prisma } from '../../db/prisma.js';
import { AppError } from '../errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { Db } from '../command/types.js';
import type { Role } from '@herbproof/shared';

export interface OrgContext {
  orgId: string;
  roles: Role[];
  isSandbox: boolean;
}

const OrgId = z.uuid();
const forbidden = (message: string) => new AppError('E_FORBIDDEN', { message });

/**
 * A user is a sandbox user if any of their memberships is in a sandbox org. Sandbox and real
 * memberships never mix (SDD §14), so one membership answers it; null = no memberships yet.
 */
export async function userIsSandbox(db: Db | Tx, userId: string): Promise<boolean | null> {
  const m = await db.membership.findFirst({
    where: { userId },
    select: { org: { select: { isSandbox: true } } },
  });
  return m ? m.org.isSandbox : null;
}

export async function resolveOrgContext(userId: string, header: unknown): Promise<OrgContext> {
  const parsed = OrgId.safeParse(header);
  if (!parsed.success) throw forbidden('A valid X-Org-Id header is required.');

  const membership = await prisma.membership.findUnique({
    where: { orgId_userId: { orgId: parsed.data, userId } },
    select: { status: true, roles: true, org: { select: { isSandbox: true } } },
  });
  // Same answer for "not a member" and "suspended": don't reveal which orgs exist.
  if (membership?.status !== 'ACTIVE') {
    throw forbidden('You are not an active member of this organisation.');
  }

  // Sandbox users can't act in real orgs and vice versa (SDD §14).
  const crossover = await prisma.membership.count({
    where: { userId, org: { isSandbox: !membership.org.isSandbox } },
  });
  if (crossover > 0) throw forbidden('Sandbox and real workspaces cannot be mixed.');

  return { orgId: parsed.data, roles: membership.roles, isSandbox: membership.org.isSandbox };
}
