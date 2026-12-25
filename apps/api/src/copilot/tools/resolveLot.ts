// resolve_lot (SDD §15.5, P74): loose text → up to 5 lots the user can see (their org's lots, R12).
// Codes match however they were typed or spoken: "pwd 01 a", "pwd-01a" and "PWD01A" all mean
// PWD-01A (case, spaces and dashes ignored); an exact code wins, then a code prefix, then a code
// containing the text, then material names (botanical or common) that contain every word.
import { gramsToKgString } from '@herbproof/shared';

import type { Ctx, Db } from '../../core/command/types.js';

export interface LotCandidate {
  code: string;
  material: string;
  qtyKg: string;
  holder: string;
  status: string;
}

/** Upper-case letters and digits only: the comparable form of a code. */
export const squash = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, '');

export function rank(
  text: string,
  lots: { code: string | null; names: string[] }[],
): { index: number; score: number }[] {
  const q = squash(text);
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
  return lots
    .map((l, index) => {
      const code = squash(l.code ?? '');
      let score = 0;
      if (q && code === q) score = 100;
      else if (q.length >= 2 && code.startsWith(q)) score = 80 - (code.length - q.length);
      else if (q.length >= 3 && code.includes(q)) score = 50;
      else if (words.length > 0) {
        const hay = l.names.join(' ').toLowerCase();
        if (words.every((w) => hay.includes(w))) score = 30;
      }
      return { index, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

export async function resolveLot(ctx: Ctx, db: Db, text: string): Promise<LotCandidate[]> {
  const lots = await db.lot.findMany({
    where: { holderOrgId: ctx.orgId, code: { not: null } },
    select: {
      code: true,
      qtyG: true,
      status: true,
      material: { select: { botanicalName: true, commonNames: true, plantPart: true } },
      holderOrg: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 2000,
  });
  const ranked = rank(
    text,
    lots.map((l) => ({ code: l.code, names: [l.material.botanicalName, ...l.material.commonNames] })),
  );
  return ranked.slice(0, 5).map(({ index }) => {
    const l = lots[index];
    if (!l) throw new Error('rank index out of range');
    const name = l.material.commonNames[0];
    return {
      code: l.code ?? '',
      material: `${name ? `${name} · ` : ''}${l.material.botanicalName} · ${l.material.plantPart.toLowerCase()}`,
      qtyKg: gramsToKgString(l.qtyG),
      holder: l.holderOrg.name,
      status: l.status,
    };
  });
}
