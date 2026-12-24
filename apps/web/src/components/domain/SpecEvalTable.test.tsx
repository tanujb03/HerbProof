import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';
import { must } from '@/test/must';

import { SpecEvalTable } from './SpecEvalTable';

const evaluation = {
  overall: 'FAIL' as const,
  specVersion: 2,
  rows: [
    {
      code: 'PB',
      name: 'Lead',
      verdict: 'NON_CONFORMING' as const,
      value: '12.4',
      unit: 'ppm',
      limit: '≤ 10',
      rule: 'MAX ≤ 10 · v2',
      note: null,
    },
    {
      code: 'AS',
      name: 'Arsenic',
      verdict: 'CONFORMING' as const,
      value: '< LOQ',
      unit: 'ppm',
      limit: '≤ 3',
      rule: 'LOQ 0.1 ≤ max · v2',
      note: 'Below the LOQ, which is within the limit',
    },
    {
      code: 'MOIST',
      name: 'Moisture',
      verdict: 'MISSING' as const,
      value: null,
      unit: '%',
      limit: '≤ 12',
      rule: 'MAX ≤ 12 · v2',
      note: null,
    },
  ],
};

describe('SpecEvalTable', () => {
  it('shows the overall verdict chip and the pinned spec version', () => {
    renderIntl(<SpecEvalTable evaluation={evaluation} pinnedOn="TO-2026-000041" />);
    expect(screen.getByText('Fail')).toBeInTheDocument();
    expect(screen.getByText('Spec v2 · pinned on TO-2026-000041')).toBeInTheDocument();
  });

  it('marks NON_CONFORMING (saffron bar + tint) and MISSING (resin bar) rows', () => {
    const { container } = renderIntl(<SpecEvalTable evaluation={evaluation} />);
    const nc = must(container.querySelector('tr[data-verdict="NON_CONFORMING"]'));
    expect(nc).toHaveClass('bg-inv-bg');
    expect(must(nc.firstElementChild).className).toContain('var(--saffron)');
    const missing = must(container.querySelector('tr[data-verdict="MISSING"]'));
    expect(must(missing.firstElementChild).className).toContain('var(--resin)');
  });

  it('renders "< LOQ" with the evaluator note, limits with units', () => {
    const { container } = renderIntl(<SpecEvalTable evaluation={evaluation} />);
    const table = must(container.querySelector('table'));
    const row = must(within(table).getByText('Arsenic').closest('tr'));
    expect(within(row).getByText('< LOQ')).toBeInTheDocument();
    expect(within(row).getByText('Below the LOQ, which is within the limit')).toBeInTheDocument();
    expect(
      within(must(within(table).getByText('Lead').closest('tr'))).getByText('≤ 10'),
    ).toBeInTheDocument();
  });

  it('phones: each parameter stacks with its verdict, result and limit (table from md up)', () => {
    const { container } = renderIntl(<SpecEvalTable evaluation={evaluation} />);
    const list = must(container.querySelector('ul'));
    expect(list).toHaveClass('md:hidden');
    expect(must(container.querySelector('table')).parentElement).toHaveClass('hidden', 'md:block');
    const items = within(list).getAllByRole('listitem');
    expect(items.map((i) => i.getAttribute('data-verdict'))).toEqual([
      'NON_CONFORMING',
      'CONFORMING',
      'MISSING',
    ]);
    const [lead, arsenic, moisture] = items.map((i) => within(i));
    expect(lead?.getByText('Non-conforming')).toBeInTheDocument();
    expect(lead?.getByText('12.4')).toBeInTheDocument();
    expect(lead?.getByText('≤ 10')).toBeInTheDocument();
    expect(arsenic?.getByText('< LOQ')).toBeInTheDocument();
    expect(moisture?.getByText('Missing')).toBeInTheDocument();
    expect(must(items[0]).className).toContain('var(--saffron)');
    expect(must(items[2]).className).toContain('var(--resin)');
  });
});
