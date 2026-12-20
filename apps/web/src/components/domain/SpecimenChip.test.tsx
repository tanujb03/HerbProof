import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { SpecimenChip } from './SpecimenChip';

import type { ReactNode } from 'react';

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe('SpecimenChip', () => {
  it('links to the lot page by default', () => {
    renderIntl(<SpecimenChip code="LOT-2026-000123" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/app/lots/LOT-2026-000123');
    expect(screen.getByText('LOT-2026-000123')).toBeInTheDocument();
  });

  it('shows a pulsing saffron dot for an investigation, announced to screen readers', () => {
    renderIntl(<SpecimenChip code="PWD-01B" alert="UNDER_INVESTIGATION" />);
    expect(screen.getByTestId('investigation-dot')).toHaveClass('investigation-pulse');
    expect(screen.getByText('Under investigation')).toHaveClass('sr-only');
  });

  it('recalled: solid swatch and a RECALLED badge; the code is not struck through', () => {
    const { container } = renderIntl(<SpecimenChip code="AGG-01" alert="RECALLED" href={null} />);
    expect(container.querySelector('[data-swatch="recalled"]')).not.toBeNull();
    expect(screen.getByText('RECALLED')).toBeInTheDocument();
    expect(screen.getByText('AGG-01').className).not.toMatch(/line-through/);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
