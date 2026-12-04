// X-Org-Id → ACTIVE membership → roles (SDD §6.3 step 2, §14). Sandbox rules join in P13.
import { z } from 'zod';

import { prisma } from '../../db/prisma.js';
import { AppError } from '../errors/AppError.js';

import type { Role } from '@herbproof/shared';

export interface OrgContext {
  orgId: string;
  roles: Role[];
  isSandbox: boolean;
}

const OrgId = z.uuid();

export async function resolveOrgContext(userId: string, header: unknown): Promise<OrgContext> {
  const parsed = OrgId.safeParse(header);
  if (!parsed.success) {
    throw new AppError('E_FORBIDDEN', { message: 'A valid X-Org-Id header is required.' });
  }
  const membership = await prisma.membership.findUnique({
    where: { orgId_userId: { orgId: parsed.data, userId } },
    select: { status: true, roles: true, org: { select: { isSandbox: true } } },
  });
  if (membership?.status !== 'ACTIVE') {
    // Same answer for "not a member" and "suspended": don't reveal which orgs exist.
    throw new AppError('E_FORBIDDEN', {
      message: 'You are not an active member of this organisation.',
    });
  }
  return { orgId: parsed.data, roles: membership.roles, isSandbox: membership.org.isSandbox };
}
