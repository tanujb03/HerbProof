import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { MassBalanceBar, balanceStatus, type BalanceLine } from './MassBalanceBar';

const IN = 180_000n;

describe('balanceStatus (shared checkBalance)', () => {
  it('balanced / under / over', () => {
    const out = (g: bigint): BalanceLine[] => [
      { g, kind: 'output' },
      { g: 500n, kind: 'loss', category: 'MOISTURE' },
    ];
    expect(balanceStatus(IN, out(179_500n))).toEqual({ state: 'BALANCED', diffG: 0n });
    expect(balanceStatus(IN, out(177_000n))).toEqual({ state: 'UNDER', diffG: 2_500n });
    expect(balanceStatus(IN, out(180_250n))).toEqual({ state: 'OVER', diffG: 750n });
  });
});

describe('MassBalanceBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the status pill after the 100 ms debounce and reports the exact status at once', () => {
    const onStatus = vi.fn();
    const lines: BalanceLine[] = [{ g: 177_500n, kind: 'output' }];
    const { rerender } = renderIntl(
      <MassBalanceBar inG={IN} outputs={lines} onStatusChange={onStatus} />,
    );
    expect(screen.getByTestId('balance-status')).toHaveTextContent('UNDER 2.500 kg');
    expect(onStatus).toHaveBeenLastCalledWith({ state: 'UNDER', diffG: 2_500n });

    rerender(
      <MassBalanceBar
        inG={IN}
        outputs={[...lines, { g: 3_250n, kind: 'sample' }]}
        onStatusChange={onStatus}
      />,
    );
    expect(onStatus).toHaveBeenLastCalledWith({ state: 'OVER', diffG: 750n });
    expect(screen.getByTestId('balance-status')).toHaveTextContent('UNDER 2.500 kg'); // not yet
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId('balance-status')).toHaveTextContent('OVER 0.750 kg');
    expect(screen.getByTestId('balance-status')).toHaveAttribute('aria-live', 'polite');
  });

  it('balanced → BALANCED, no remainder or overflow segment', () => {
    const { container } = renderIntl(
      <MassBalanceBar
        inG={IN}
        outputs={[
          { g: 170_000n, kind: 'output' },
          { g: 9_000n, kind: 'loss', category: 'MOISTURE' },
          { g: 1_000n, kind: 'sample' },
        ]}
      />,
    );
    expect(screen.getByTestId('balance-status')).toHaveTextContent('BALANCED');
    expect(container.querySelector('[data-kind="remaining"]')).toBeNull();
    expect(container.querySelector('[data-kind="over"]')).toBeNull();
    expect(screen.getAllByText('180.000', { selector: '.sr-only' })).toHaveLength(2); // IN and OUT + LOSS
  });
});
