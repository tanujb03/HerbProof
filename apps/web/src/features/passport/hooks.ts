'use client';

// Public passports (SDD §12.7).
import { useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName } from '@/lib/api/registry';

export const passportInvalidations = {
  'passport.publish': ['lot.get', 'lot.records'],
  'passport.revoke': ['lot.get', 'lot.records'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const usePassportCommand = <N extends keyof typeof passportInvalidations>(name: N) =>
  useCommand(name, passportInvalidations[name]);
