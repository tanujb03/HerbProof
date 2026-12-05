// Evidence queries: storage usage for the settings screen (SDD §17, ADR-0006).
import { z } from 'zod';

import { StorageUsageDTO } from '@herbproof/shared';

import { defineQuery } from '../../core/command/defineQuery.js';
import { storageUsage } from '../../core/storage/budget.js';

export const storageUsageQuery = defineQuery({
  name: 'storage.usage',
  roles: 'ANY_MEMBER',
  input: z.object({}),
  output: StorageUsageDTO,
  describe: {
    en: "How much file storage your organisation uses, and what's left",
    hi: 'आपका संगठन कितना फ़ाइल संग्रहण इस्तेमाल करता है, और कितना बचा है',
    mr: 'तुमची संस्था किती फाइल साठवण वापरते आणि किती उरली आहे',
  },
  handler: (ctx, _input, db) => storageUsage(db, ctx),
  copilot: { expose: true },
});
