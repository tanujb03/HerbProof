import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EmptyState } from './EmptyState';
import { CardSkeleton, TimelineSkeleton } from './Skeletons';

describe('EmptyState', () => {
  it('sketch, title, body and one action', () => {
    const { container } = render(
      <EmptyState
        sketch="empty-root"
        title="No lots yet."
        body="Record your first harvest."
        action={<button>Record harvest</button>}
      />,
    );
    // jsdom drops mask-image from the CSSOM; the sketch file is still what the component asks for.
    expect(container.querySelector('[data-sketch="empty-root"]')).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'No lots yet.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record harvest' })).toBeInTheDocument();
  });
});

describe('Skeletons', () => {
  it('announce busy and use the shimmer', () => {
    const { container } = render(
      <>
        <TimelineSkeleton events={2} />
        <CardSkeleton />
      </>,
    );
    expect(screen.getAllByRole('status')).toHaveLength(2);
    expect(container.querySelectorAll('.skeleton-shimmer').length).toBeGreaterThan(4);
  });
});
