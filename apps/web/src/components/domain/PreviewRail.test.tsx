import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';

import { PreviewRail } from './PreviewRail';

describe('PreviewRail', () => {
  it('renders code, context, key/value rows, note and actions in a labelled aside', () => {
    renderIntl(
      <PreviewRail
        id="a"
        label="Preview"
        code="SMP-2026-000033"
        context="From PWD-01B"
        rows={[
          { label: 'Mass', value: '0.400 kg' },
          { label: 'Lab', value: 'Shree Labs' },
        ]}
        note="Not sent yet."
        actions={<button type="button">Open order</button>}
      />,
    );
    const rail = screen.getByRole('complementary', { name: 'Preview' });
    expect(rail).toHaveTextContent('SMP-2026-000033');
    expect(screen.getByText('0.400 kg')).toBeInTheDocument();
    expect(screen.getByText('Not sent yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open order' })).toBeInTheDocument();
  });
});

describe('Notice', () => {
  it('is a status with its title and body', async () => {
    const { Notice } = await import('./Notice');
    renderIntl(
      <Notice tone="warn" title="Returned to you">
        TAMC method missing
      </Notice>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Returned to you');
    expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'warn');
  });
});
