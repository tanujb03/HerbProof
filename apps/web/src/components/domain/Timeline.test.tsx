import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';
import { must } from '@/test/must';

import { Timeline } from './Timeline';

const events = [
  {
    id: '1',
    kind: 'decided' as const,
    title: 'QA decision',
    actor: 'Meera',
    org: 'Prakriti Botanicals',
    at: '2026-12-14T05:12:00Z',
    via: 'COPILOT',
    before: { status: 'OPEN' },
    after: { status: 'DECIDED' },
  },
  {
    id: '2',
    kind: 'transfer' as const,
    title: 'Dispatched',
    org: 'Collector A',
    at: '2026-12-13T04:00:00Z',
  },
];

describe('Timeline', () => {
  it('shows title, actor · org, the IST mono stamp and the via COPILOT badge', () => {
    renderIntl(<Timeline events={events} />);
    expect(screen.getByText('QA decision')).toBeInTheDocument();
    expect(screen.getByText('Meera · Prakriti Botanicals')).toBeInTheDocument();
    expect(screen.getByText('14 DEC 2026 · 10:42')).toBeInTheDocument();
    expect(screen.getByText('via COPILOT')).toBeInTheDocument();
  });

  it('keeps before/after collapsed until asked', async () => {
    renderIntl(<Timeline events={events} />);
    const toggle = screen.getByRole('button', { name: 'Show changes' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/"DECIDED"/)).toBeNull();
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Hide changes' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByText(/"DECIDED"/)).toBeInTheDocument();
  });

  it('no toggle without before/after', () => {
    renderIntl(<Timeline events={[must(events[1])]} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
