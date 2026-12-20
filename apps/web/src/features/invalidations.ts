// Every command's invalidation list, merged from the feature modules (the test checks completeness).

import { catalogInvalidations } from './catalog/hooks';
import { labInvalidations } from './lab/hooks';
import { lineageInvalidations } from './lineage/hooks';
import { lotInvalidations } from './lots/hooks';
import { notificationInvalidations } from './notifications/hooks';
import { operationInvalidations } from './operations/hooks';
import { orgInvalidations } from './org/hooks';
import { passportInvalidations } from './passport/hooks';
import { profileInvalidations } from './profile/hooks';
import { qaInvalidations } from './qa/hooks';
import { sandboxInvalidations } from './sandbox/hooks';
import { transferInvalidations } from './transfers/hooks';

import type { Invalidation } from '@/lib/api/hooks';
import type { CommandName } from '@/lib/api/registry';

export const invalidations: Record<CommandName, Invalidation> = {
  ...lotInvalidations,
  ...operationInvalidations,
  ...transferInvalidations,
  ...labInvalidations,
  ...qaInvalidations,
  ...lineageInvalidations,
  ...catalogInvalidations,
  ...orgInvalidations,
  ...passportInvalidations,
  ...notificationInvalidations,
  ...profileInvalidations,
  ...sandboxInvalidations,
};
