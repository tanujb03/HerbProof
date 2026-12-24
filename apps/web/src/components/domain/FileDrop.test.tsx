import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { FileDrop } from './FileDrop';
import { TabLabel } from './TabLabel';

describe('FileDrop', () => {
  it('passes chosen and dropped files to onFiles; disabled ignores drops', async () => {
    const onFiles = vi.fn();
    const { rerender } = renderIntl(<FileDrop label="Drop the CoA PDF" onFiles={onFiles} />);
    const file = new File(['%PDF'], 'coa.pdf', { type: 'application/pdf' });
    await userEvent.upload(screen.getByTestId('file-drop-input'), file);
    expect(onFiles).toHaveBeenLastCalledWith([file]);
    fireEvent.drop(screen.getByRole('button', { name: /Drop the CoA PDF/ }), {
      dataTransfer: { files: [file] },
    });
    expect(onFiles).toHaveBeenCalledTimes(2);
    rerender(<FileDrop label="Drop the CoA PDF" onFiles={onFiles} disabled />);
    fireEvent.drop(screen.getByRole('button', { name: /Drop the CoA PDF/ }), {
      dataTransfer: { files: [file] },
    });
    expect(onFiles).toHaveBeenCalledTimes(2);
  });
});

describe('TabLabel', () => {
  it('shows the count pill, including 0, and nothing while unknown', () => {
    const { rerender } = renderIntl(<TabLabel label="Incoming" count={3} />);
    expect(screen.getByText('3')).toBeInTheDocument();
    rerender(<TabLabel label="Incoming" count={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();
    rerender(<TabLabel label="Incoming" count={undefined} />);
    expect(screen.queryByText('0')).toBeNull();
  });
});
