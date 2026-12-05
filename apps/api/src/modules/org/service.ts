// Org module helpers: DTO mapping, slugs, invite tokens, roles implied by org kinds.
import { createHash, randomBytes } from 'node:crypto';

import { AppError } from '../../core/errors/AppError.js';

import type { Tx } from '../../db/tx.js';
import type { MembershipDTO, OrgDTO, OrgKind, PartnerLinkDTO, Role } from '@herbproof/shared';

/** The creator becomes ORG_ADMIN plus the working roles each kind needs (SDD §4.1–§4.2). */
const KIND_ROLES: Record<OrgKind, Role[]> = {
  COLLECTOR: ['COLLECTOR'],
  PROCESSOR: ['PROCESSOR'],
  LAB: ['LAB_TECH', 'LAB_SIGNATORY'],
  MANUFACTURER: ['QA_MANAGER'],
};

export function rolesForCreator(kinds: OrgKind[]): Role[] {
  return [...new Set<Role>(['ORG_ADMIN', ...kinds.flatMap((k) => KIND_ROLES[k])])];
}

const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';

function randomSuffix(length: number): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => BASE32[b % 32]).join('');
}

/** "Shree Ram Herbs" → "shree-ram-herbs-k3x9". Non-Latin names fall back to "org-…". */
export async function uniqueSlug(tx: Tx, name: string): Promise<string> {
  const base =
    name
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'org';
  for (let i = 0; i < 5; i++) {
    const slug = `${base}-${randomSuffix(4)}`;
    const taken = await tx.organization.findUnique({ where: { slug }, select: { id: true } });
    if (!taken) return slug;
  }
  throw new AppError('E_INTERNAL', { message: 'Could not allocate an organisation slug.' });
}

/** 32 random bytes, base64url. Only its sha256 is stored (SDD §9.2 invite.token_hash). */
export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashInviteToken(token) };
}

export function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function toOrgDTO(o: {
  id: string;
  slug: string;
  name: string;
  kinds: OrgKind[];
  district: string | null;
  state: string | null;
  isSandbox: boolean;
  createdAt: Date;
}): OrgDTO {
  return {
    id: o.id,
    slug: o.slug,
    name: o.name,
    kinds: o.kinds,
    district: o.district,
    state: o.state,
    isSandbox: o.isSandbox,
    createdAt: o.createdAt.toISOString(),
  };
}

export function toMembershipDTO(m: {
  id: string;
  orgId: string;
  userId: string;
  roles: Role[];
  status: MembershipDTO['status'];
}): MembershipDTO {
  return { id: m.id, orgId: m.orgId, userId: m.userId, roles: m.roles, status: m.status };
}

export function toPartnerLinkDTO(l: {
  id: string;
  orgAId: string;
  orgBId: string;
  status: PartnerLinkDTO['status'];
  requestedByOrg: string;
  createdAt: Date;
  decidedAt: Date | null;
}): PartnerLinkDTO {
  return {
    id: l.id,
    orgAId: l.orgAId,
    orgBId: l.orgBId,
    status: l.status,
    requestedByOrg: l.requestedByOrg,
    createdAt: l.createdAt.toISOString(),
    decidedAt: l.decidedAt?.toISOString() ?? null,
  };
}

/** Refuse a change that would leave the org without an ACTIVE ORG_ADMIN. */
export async function assertAdminRemains(
  tx: Tx,
  orgId: string,
  changedUserId: string,
): Promise<void> {
  const others = await tx.membership.count({
    where: { orgId, status: 'ACTIVE', roles: { has: 'ORG_ADMIN' }, userId: { not: changedUserId } },
  });
  if (others === 0) throw new AppError('E_LAST_ADMIN');
}
