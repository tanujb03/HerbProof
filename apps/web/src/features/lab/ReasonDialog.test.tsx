import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { ReasonDialog } from './ReasonDialog';

describe('ReasonDialog', () => {
  it('needs at least 10 characters before it confirms, and passes the trimmed reason', async () => {
    const onConfirm = vi.fn(() => Promise.resolve());
    renderIntl(
      <ReasonDialog
        open
        onOpenChange={() => {}}
        title="Reject this order?"
        label="Reason"
        confirm="Reject order"
        onConfirm={onConfirm}
      />,
    );
    const button = screen.getByRole('button', { name: 'Reject order' });
    await userEvent.type(screen.getByRole('textbox', { name: /Reason/ }), 'too short');
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: /Reason/ }), ' now  ');
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onConfirm).toHaveBeenCalledWith('too short now');
  });
});
