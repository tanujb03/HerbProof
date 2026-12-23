import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderIntl } from '@/test/intl';

import { AlertBanner } from './AlertBanner';
import { QueueRow } from './QueueRow';
import { ReadoutStrip } from './ReadoutStrip';

import type { ReactNode } from 'react';

vi.mock('@/lib/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe('QueueRow', () => {
  it('is one link with code, title, subtitle, status label and age', () => {
    renderIntl(
      <ul>
        <QueueRow
          kind="TRANSFER"
          code="TR-2026-000012"
          title="Ashwagandha root · 172.000 kg"
          subtitle="From Sahyadri Collectors"
          status="DISPATCHED"
          age="2d"
          href="/app/transfers/x"
        />
      </ul>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/app/transfers/x');
    expect(link).toHaveTextContent('TR-2026-000012');
    expect(link).toHaveTextContent('From Sahyadri Collectors');
    expect(link).toHaveTextContent('In transit'); // status.transfer.DISPATCHED
    expect(link).toHaveTextContent('2d');
  });
});

describe('ReadoutStrip', () => {
  it('renders selectable readouts as buttons', async () => {
    const onSelect = vi.fn();
    renderIntl(
      <ReadoutStrip
        label="Your queue"
        items={[
          { key: 'a', label: 'Incoming', value: '3', onSelect },
          { key: 'b', label: 'Ready', value: '5' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Incoming/ }));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('AlertBanner', () => {
  it('announces as a status with its action', () => {
    renderIntl(
      <AlertBanner variant="investigation" action={<button type="button">Open trace →</button>}>
        PWD-01B is under investigation.
      </AlertBanner>,
    );
    const banner = screen.getByRole('status');
    expect(banner).toHaveAttribute('data-variant', 'investigation');
    expect(banner).toHaveTextContent('PWD-01B is under investigation.');
    expect(screen.getByRole('button', { name: 'Open trace →' })).toBeInTheDocument();
  });
});
