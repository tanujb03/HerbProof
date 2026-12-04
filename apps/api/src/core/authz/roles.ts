// Role sets per command family (SDD §4.3 permission matrix, §12.4 catalog).
import type { Role } from '@herbproof/shared';

export const ROLES = {
  admin: ['ORG_ADMIN'],
  catalog: ['ORG_ADMIN', 'QA_MANAGER'],
  sites: ['ORG_ADMIN', 'COLLECTOR', 'PROCESSOR'],
  lots: ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'],
  merge: ['PROCESSOR', 'QA_MANAGER'],
  split: ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'],
  process: ['PROCESSOR'],
  custody: ['COLLECTOR', 'PROCESSOR', 'QA_MANAGER'],
  sampling: ['PROCESSOR', 'QA_MANAGER'],
  testRequest: ['PROCESSOR', 'QA_MANAGER'],
  labDecide: ['LAB_TECH', 'LAB_SIGNATORY'],
  labEntry: ['LAB_TECH'],
  labSign: ['LAB_SIGNATORY'],
  qa: ['QA_MANAGER'],
} as const satisfies Record<string, readonly Role[]>;

export const ALL_ROLES: readonly Role[] = [
  'ORG_ADMIN',
  'COLLECTOR',
  'PROCESSOR',
  'LAB_TECH',
  'LAB_SIGNATORY',
  'QA_MANAGER',
];

/** Mutable copy for a definition's `roles`. */
export const roles = (family: keyof typeof ROLES): Role[] => [...ROLES[family]];
