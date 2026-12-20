import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { QtyInput } from './QtyInput';

function Harness({ onChange }: { onChange: (t: string, g: bigint | null) => void }) {
  const [v, setV] = useState('');
  return (
    <QtyInput
      aria-label="qty"
      value={v}
      onChange={(t, g) => {
        setV(t);
        onChange(t, g);
      }}
    />
  );
}

describe('QtyInput', () => {
  it('typing 120.5 → 120500n grams, with an en-IN grouped helper', async () => {
    const onChange = vi.fn();
    renderIntl(<Harness onChange={onChange} />);
    await userEvent.type(screen.getByLabelText('qty'), '120.5');
    expect(onChange).toHaveBeenLastCalledWith('120.5', 120500n);
    expect(screen.getByText('= 1,20,500 g')).toBeInTheDocument();
  });

  it('1.2345 → error, aria-invalid, grams null', async () => {
    const onChange = vi.fn();
    renderIntl(<Harness onChange={onChange} />);
    const input = screen.getByLabelText('qty');
    await userEvent.type(input, '1.2345');
    expect(onChange).toHaveBeenLastCalledWith('1.2345', null);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Up to 3 decimals in kg.')).toBeInTheDocument();
  });

  it('negative input → qty.negative', async () => {
    renderIntl(<Harness onChange={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('qty'), '-2');
    expect(screen.getByText('Quantity can’t be negative.')).toBeInTheDocument();
  });

  it('quintal unit: 1.5 q → 150000 g, reported as kg text', async () => {
    const onChange = vi.fn();
    renderIntl(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'q' }));
    await userEvent.type(screen.getByLabelText('qty'), '1.5');
    expect(onChange).toHaveBeenLastCalledWith('150.000', 150000n);
  });
});
