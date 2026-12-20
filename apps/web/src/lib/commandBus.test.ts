import { describe, expect, it, vi } from 'vitest';

import { commandBus } from './commandBus';

describe('commandBus', () => {
  it('delivers { name, receipt } to listeners until they unsubscribe', () => {
    const fn = vi.fn();
    const off = commandBus.on(fn);
    const event = {
      name: 'lot.submit' as const,
      receipt: { command: 'lot.submit', auditIds: [], at: 'x' },
    };
    commandBus.emit(event);
    off();
    commandBus.emit(event);
    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith(event);
  });
});
