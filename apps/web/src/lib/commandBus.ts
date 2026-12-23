// Command bus (P54): `{ name, receipt }` after every successful command. The Follow-the-lot tour and
// Story mode listen to it (CLAUDE.md: emit after a successful command).
import { createEmitter } from '@/lib/emitter';

import type { CommandName, MULTIPART_COMMANDS } from '@/lib/api/registry';

export interface Receipt {
  command: string;
  auditIds: string[];
  at: string;
}

export interface CommandEvent {
  /** JSON commands, plus the multipart evidence uploads (lib uploadEvidence). */
  name: CommandName | (typeof MULTIPART_COMMANDS)[number];
  receipt: Receipt;
}

const bus = createEmitter<{ command: CommandEvent }>();

export const commandBus = {
  emit: (event: CommandEvent) => {
    bus.emit('command', event);
  },
  on: (fn: (event: CommandEvent) => void) => bus.on('command', fn),
};
