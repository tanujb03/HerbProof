import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SpecimenThumb } from '@/components/domain/SpecimenThumb';
import { renderIntl } from '@/test/intl';

import { PageHeader } from './PageHeader';

describe('PageHeader (shell §5, v1.4)', () => {
  it('brackets a string kicker, shows readouts and draws the tick rule', () => {
    const { container } = renderIntl(
      <PageHeader
        kicker="INVENTORY"
        title="Lots"
        description="Everything your organisation holds or has held."
        readouts={[
          { key: 'held', label: 'HELD', value: '1,234.500 kg' },
          { key: 'flagged', label: 'FLAGGED', value: '2 lots', alert: true },
        ]}
      />,
    );
    expect(container.textContent).toContain('[ INVENTORY ]');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Lots');
    expect(screen.getByText('2 lots')).toHaveClass('text-bad-fg');
    expect(container.querySelector('[data-slot="tick-rule"]')).not.toBeNull();
  });

  it('keeps a non-string kicker as given (lot detail material line)', () => {
    const { container } = renderIntl(
      <PageHeader kicker={<span>ASHWAGANDHA · ROOT</span>} title="X" />,
    );
    expect(container.textContent).toContain('ASHWAGANDHA · ROOT');
    expect(container.textContent).not.toContain('[');
  });
});

describe('SpecimenThumb', () => {
  it('shows the flag dot only when flagged', () => {
    const { container, rerender } = renderIntl(<SpecimenThumb />);
    expect(container.querySelector('[data-flagged]')).toBeNull();
    rerender(<SpecimenThumb flagged />);
    expect(container.querySelector('[data-flagged]')).not.toBeNull();
  });
});
