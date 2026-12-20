import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { DispositionAllocator, isDispositionValid, type Disposition } from './DispositionAllocator';

const UNDER = 179_500n;

function Harness({ onDecide }: { onDecide: () => void }) {
  const [value, setValue] = useState<Disposition>({ accept: 0n, quarantine: 0n, reject: 0n });
  const [reason, setReason] = useState('');
  return (
    <DispositionAllocator
      underReviewG={UNDER}
      value={value}
      onChange={setValue}
      reason={reason}
      onReasonChange={setReason}
      onDecide={onDecide}
    />
  );
}

describe('isDispositionValid', () => {
  it('needs remaining = 0 g exactly and a reason of ≥ 10 characters', () => {
    const v = { accept: 170_000n, quarantine: 9_500n, reject: 0n };
    expect(isDispositionValid(UNDER, v, 'Moisture high')).toBe(true);
    expect(isDispositionValid(UNDER, v, 'too short')).toBe(false);
    expect(isDispositionValid(UNDER, { ...v, reject: 1n }, 'Moisture high')).toBe(false);
  });
});

describe('DispositionAllocator', () => {
  it('enables Decide only when fully allocated with a reason', async () => {
    const onDecide = vi.fn();
    renderIntl(<Harness onDecide={onDecide} />);
    const decide = screen.getByRole('button', { name: 'Decide' });
    expect(decide).toBeDisabled();
    expect(screen.getByTestId('remaining')).toHaveTextContent('179.500 kg');

    await userEvent.type(screen.getByLabelText('Accept'), '170');
    await userEvent.type(screen.getByLabelText('Quarantine'), '9.5');
    expect(screen.getByTestId('remaining')).toHaveTextContent('0.000 kg');
    expect(screen.getByTestId('remaining')).toHaveClass('text-ok-fg');
    expect(decide).toBeDisabled(); // no reason yet

    await userEvent.type(screen.getByLabelText(/Reason/), 'Moisture above limit');
    expect(decide).toBeEnabled();
    await userEvent.click(decide);
    expect(onDecide).toHaveBeenCalledOnce();
  });

  it('over-allocation turns remaining saffron and keeps Decide disabled', async () => {
    renderIntl(<Harness onDecide={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Reject'), '200');
    expect(screen.getByTestId('remaining')).toHaveTextContent('-20.500 kg');
    expect(screen.getByTestId('remaining')).toHaveClass('text-bad-fg');
    expect(screen.getByRole('button', { name: 'Decide' })).toBeDisabled();
  });
});
