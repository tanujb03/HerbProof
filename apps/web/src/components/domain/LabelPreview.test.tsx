import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';

import { ChecklistCard } from './ChecklistCard';
import { LabelPreview } from './LabelPreview';

describe('LabelPreview', () => {
  it('shows the draft label: name, botanical line, quantity in kg (3 decimals), meta', () => {
    renderIntl(
      <LabelPreview
        name="Ashwagandha"
        detail={<i>Withania somnifera</i>}
        grams={4_200n}
        meta={<span>From LOT-2026-000460</span>}
      />,
    );
    const card = screen.getByLabelText('label preview');
    expect(within(card).getByText('DRAFT')).toBeInTheDocument();
    expect(within(card).getByText('Code assigned on submit')).toBeInTheDocument();
    expect(within(card).getByText('Ashwagandha')).toBeInTheDocument();
    expect(within(card).getByText('Withania somnifera').tagName).toBe('I');
    expect(card).toHaveTextContent('4.200');
    expect(within(card).getByText('From LOT-2026-000460')).toBeInTheDocument();
  });

  it('shows 0.000 before a quantity is entered', () => {
    renderIntl(<LabelPreview name="—" grams={null} />);
    expect(screen.getByLabelText('label preview')).toHaveTextContent('0.000');
  });
});

describe('ChecklistCard', () => {
  it('marks met requirements with a check and an announcement, others muted', () => {
    renderIntl(
      <ChecklistCard
        title="To submit"
        doneLabel="done"
        items={[
          { key: 'a', label: 'Process steps', done: true },
          { key: 'b', label: 'Output form', done: false },
        ]}
      />,
    );
    const [met, open] = screen.getAllByRole('listitem');
    expect(met).toHaveAttribute('data-done', 'true');
    expect(met).toHaveTextContent('Process stepsdone');
    expect(open).toHaveAttribute('data-done', 'false');
    expect(open).toHaveClass('text-fg-muted');
  });
});
