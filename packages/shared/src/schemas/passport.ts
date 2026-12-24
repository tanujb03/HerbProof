// Public passport (SDD §12.7), notifications, My Work, live lot (P47).
//
// The passport is a STRICT whitelist. Every lot field in it is taken from the strict public lot
// view (PublicLotDTO / toPublicLot); nothing else about the lot, its people or its quantities is
// published. A stray key anywhere fails validation.
import { z } from 'zod';

import { Form, LotStatus, PlantPart, ProcessStep } from '../enums.js';
import { PARAM_GROUPS } from '../paramGroups.js';

import { LotAlert } from './lots.js';

/** Verbatim from the HerbProof Screens canvas (Passport artboard). The web shows its translation. */
export const PASSPORT_DISCLAIMER =
  'This passport shows records entered by the organisations named above. HerbProof does not test materials. Limits shown in the sandbox are demo values, not official pharmacopoeial limits. Not medical advice.';

export const PassportDTO = z
  .object({
    slug: z.string(),
    publishedAt: z.string(),
    issuer: z.object({ name: z.string() }).strict(),
    /** "Synthetic demo data" badge. */
    sandbox: z.boolean(),
    lot: z
      .object({
        code: z.string().nullable(),
        status: z.enum(LotStatus),
        alert: LotAlert,
        /** When the alert began: the oldest open flag, or the recall. */
        alertSince: z.string().nullable(),
        material: z
          .object({
            botanicalName: z.string(),
            commonNames: z.array(z.string()),
            plantPart: z.enum(PlantPart),
          })
          .strict(),
        form: z.enum(Form),
        holderName: z.string(),
      })
      .strict(),
    origin: z
      .object({
        /** Source sites at their public precision (district only where allowed). */
        places: z.array(z.object({ district: z.string().nullable(), state: z.string() }).strict()),
        /** Share of the lot's mass from wild vs cultivated sources, percent with 1 decimal. */
        wildPct: z.string(),
        cultivatedPct: z.string(),
        sourceLotCount: z.number().int(),
        harvestYears: z.array(z.number().int()),
      })
      .strict(),
    process: z.array(
      z
        .object({
          kind: z.enum(['COLLECTED', 'MERGED', 'PROCESSED', 'SPLIT', 'DISPOSED', 'RECEIVED']),
          steps: z.array(z.enum(ProcessStep)),
          count: z.number().int(),
          orgName: z.string().nullable(),
          at: z.string(),
        })
        .strict(),
    ),
    tests: z.array(
      z
        .object({
          group: z.enum(PARAM_GROUPS),
          result: z.enum(['CONFORMING', 'NON_CONFORMING', 'MISSING', 'NOT_TESTED']),
          evidence: z.enum(['LAB_SIGNED']).nullable(),
        })
        .strict(),
    ),
    disclaimer: z.literal(PASSPORT_DISCLAIMER),
  })
  .strict();
export type PassportDTO = z.infer<typeof PassportDTO>;

export const PassportPublishInput = z.object({ lotId: z.uuid() });
export const PassportRevokeInput = z.object({ lotId: z.uuid() });
export const PassportRefDTO = z.object({
  lotId: z.uuid(),
  slug: z.string(),
  path: z.string(),
  publishedAt: z.string(),
  revokedAt: z.string().nullable(),
});

// ── Notifications ──
export const NotificationListInput = z.object({
  cursor: z.string().max(60).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export const NotificationDTO = z.object({
  id: z.uuid(),
  type: z.string(),
  entityType: z.string(),
  entityId: z.uuid(),
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
  read: z.boolean(),
});
export const NotificationListOutput = z.object({
  items: z.array(NotificationDTO),
  unread: z.number().int(),
  nextCursor: z.string().nullable(),
});
export const NotificationMarkReadInput = z.object({
  notificationIds: z.array(z.uuid()).min(1).max(100),
});
export const NotificationMarkResult = z.object({ userId: z.uuid(), marked: z.number().int() });

// ── My Work (screen 06) ──
export const MyWorkItem = z.object({
  kind: z.enum([
    'LOT',
    'TRANSFER',
    'SAMPLE',
    'TEST_ORDER',
    'RESULT_SET',
    'QA_REVIEW',
    'FLAG',
    'INVITE',
    'PARTNER',
    'SPEC_VERSION',
  ]),
  id: z.uuid(),
  code: z.string().nullable(),
  title: z.string(),
  /** Lot-related rows: the botanical name, shown in italics after the common-name title. */
  botanicalName: z.string().nullable().optional(),
  subtitle: z.string().nullable(),
  status: z.string(),
  at: z.string(),
  dueAt: z.string().nullable(),
  href: z.string(),
});
export const MyWorkSection = z.object({
  key: z.string(),
  count: z.number().int(),
  items: z.array(MyWorkItem),
});
export const MyWorkDTO = z.object({
  sections: z.array(MyWorkSection),
  investigationBanner: z
    .object({
      count: z.number().int(),
      lotCode: z.string().nullable(),
      raisedByOrgName: z.string(),
      since: z.string(),
      href: z.string(),
    })
    .nullable(),
});
export type MyWorkDTO = z.infer<typeof MyWorkDTO>;

// ── Live lot (landing) ──
export const LiveLotDTO = z
  .object({
    /** RESETTING while the shared sandbox is rebuilt (lot is then null). */
    state: z.enum(['READY', 'RESETTING', 'FAILED']),
    lot: z
      .object({ code: z.string(), statusLabel: z.string(), at: z.string() })
      .strict()
      .nullable(),
  })
  .strict();

// ── Sandbox (P48, SDD §14, screen 02) ──
export const StoryCheckpoint = z.enum(['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9']);
export const SandboxResetInput = z.object({ to: z.enum(['S0', 'FULL']).default('FULL') });
/** The reset answers at once; the rebuild runs in the background (`joined` = one was already running). */
export const SandboxResetDTO = z.object({
  to: z.enum(['S0', 'FULL']),
  resetId: z.uuid(),
  state: z.literal('RESETTING'),
  joined: z.boolean(),
  retryAfterS: z.number().int(),
});
export const SandboxState = z.enum(['READY', 'RESETTING', 'FAILED']);
export const SandboxStatusDTO = z.object({
  state: SandboxState,
  since: z.string(),
  /** Duration of the last finished rebuild. */
  lastMs: z.number().int().nullable(),
  lastTo: z.string().nullable(),
  error: z.string().nullable(),
});
export const SandboxCheckpointInput = z.object({ checkpoint: StoryCheckpoint });
export const SandboxCheckpointDTO = z.object({ checkpoint: StoryCheckpoint, at: z.string() });
/** `storyId` is the visitor's `hp_story` cookie (a uuid the web keeps per browser). */
export const StoryProgressInput = z.object({ storyId: z.uuid() });
export const StoryAdvanceInput = z.object({
  storyId: z.uuid(),
  step: z.number().int().min(1).max(9),
  /** SKIP = "Next stop" without doing it; DONE = a read-only stop the web saw completed (stop 9). */
  kind: z.enum(['SKIP', 'DONE']).default('SKIP'),
});
export const StoryAdvanceDTO = z.object({
  storyId: z.uuid(),
  step: z.number().int(),
  kind: z.enum(['SKIP', 'DONE']),
});
export const StoryProgressDTO = z.object({
  since: z.string().nullable(),
  steps: z.array(
    z.object({
      step: z.number().int(),
      done: z.boolean(),
      how: z.enum(['DONE', 'SKIPPED']).nullable(),
    }),
  ),
  /** The first stop not done yet, or null when all nine are done. */
  current: z.number().int().nullable(),
});
export const SandboxRoleDTO = z.object({
  key: z.string(),
  label: z.string(),
  orgName: z.string(),
  station: z.string(),
  hint: z.string(),
  character: z.string(),
});
