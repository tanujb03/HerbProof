// Transfer queries (SDD §12.4): transfer.list (incoming/outgoing), transfer.get.
import {
  TransferDTO,
  TransferGetInput,
  TransferListInput,
  TransferListOutput,
} from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { AppError } from '../../core/errors/AppError.js';

import { toTransferDTO, transferInclude } from './dto.js';

import type { Prisma } from '../../generated/prisma/client.js';

export const transferList = defineQuery({
  name: 'transfer.list',
  roles: 'ANY_MEMBER',
  input: TransferListInput,
  output: TransferListOutput,
  describe: {
    en: 'List incoming or outgoing transfers, newest first (filter by status)',
    hi: 'आने वाले या जाने वाले ट्रांसफ़र की सूची, नवीनतम पहले (स्थिति से छाँटें)',
    mr: 'येणारी किंवा जाणारी हस्तांतरणे, नवीनतम आधी (स्थितीनुसार)',
  },
  handler: async (ctx, input, db) => {
    const where: Prisma.TransferWhereInput = {
      ...(input.dir === 'incoming' ? { toOrgId: ctx.orgId } : { fromOrgId: ctx.orgId }),
      ...(input.status && { status: input.status }),
    };
    if (input.cursor) {
      // uuidv7 ids sort by creation time, so the id alone is a stable cursor.
      if (!/^[0-9a-f-]{36}$/.test(input.cursor)) {
        throw new AppError('E_VALIDATION', { message: 'Invalid cursor.', field: 'cursor' });
      }
      where.id = { lt: input.cursor };
    }
    const rows = await db.transfer.findMany({
      where,
      orderBy: { id: 'desc' },
      take: input.limit + 1,
      include: transferInclude,
    });
    const page = rows.slice(0, input.limit);
    return {
      items: page.map((t) => toTransferDTO(t, ctx.orgId)),
      nextCursor: rows.length > input.limit ? (page.at(-1)?.id ?? null) : null,
    };
  },
  copilot: { expose: true },
});

export const transferGet = defineQuery({
  name: 'transfer.get',
  roles: 'ANY_MEMBER',
  input: TransferGetInput,
  output: TransferDTO,
  describe: {
    en: 'Show a transfer by its code: lot, parties, quantities and discrepancy',
    hi: 'कोड से ट्रांसफ़र दिखाएँ: लॉट, पक्ष, मात्रा और अंतर',
    mr: 'कोडनुसार हस्तांतरण दाखवा: लॉट, पक्ष, प्रमाण आणि तफावत',
  },
  handler: async (ctx, input, db) => {
    const t = await db.transfer.findUnique({
      where: input.code ? { code: input.code } : { id: input.transferId ?? '' },
      include: transferInclude,
    });
    if (!t || (t.fromOrgId !== ctx.orgId && t.toOrgId !== ctx.orgId)) {
      throw new AppError('E_NOT_FOUND', { message: 'Transfer not found.' });
    }
    return toTransferDTO(t, ctx.orgId);
  },
  copilot: { expose: true },
});
