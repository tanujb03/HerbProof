// SPIKE (P14): one READ tool, wired by hand to the registry query `me` (P74 generates tools).
import { runQuery } from '../../core/command/runner.js';

import { currentUserCtx } from './context.js';

export const ME_SUMMARY_DESCRIPTION =
  "Summarise the signed-in user: their name and the organisations they belong to, with roles. Use for 'who am I' or 'which orgs am I in'.";

export async function meSummary(): Promise<{
  name: string;
  organisations: { name: string; roles: string[]; status: string }[];
}> {
  const res = await runQuery('me', {}, { ...currentUserCtx(), via: 'COPILOT' });
  const data = res.data as {
    user: { name: string };
    memberships: { orgName: string; roles: string[]; status: string }[];
  };
  return {
    name: data.user.name,
    organisations: data.memberships.map((m) => ({
      name: m.orgName,
      roles: m.roles,
      status: m.status,
    })),
  };
}
