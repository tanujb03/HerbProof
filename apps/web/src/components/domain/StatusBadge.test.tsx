import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderIntl } from '@/test/intl';

import { EvidenceBadge } from './EvidenceBadge';
import { Readout } from './Readout';
import { statusStyle } from './status';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('shows the localised label, never the enum literal', () => {
    renderIntl(<StatusBadge kind="lot" value="IN_TRANSIT" />);
    expect(screen.getByText('In transit')).toBeInTheDocument();
    expect(screen.queryByText('IN_TRANSIT')).not.toBeInTheDocument();
  });

  it('maps values to the DS §2.3 families', () => {
    expect(statusStyle('lot', 'ACTIVE').family).toBe('ok');
    expect(statusStyle('verdict', 'NON_CONFORMING').family).toBe('bad');
    expect(statusStyle('alert', 'UNDER_INVESTIGATION').family).toBe('investigation');
    expect(statusStyle('lot', 'QUARANTINED').family).toBe('warn');
    expect(statusStyle('verdict', 'NOT_TESTED').family).toBe('neutral');
    expect(statusStyle('verdict', 'REPORTED').family).toBe('reported');
    expect(statusStyle('order', 'SOMETHING_NEW').family).toBe('neutral');
  });

  it('carries colour + icon + text', () => {
    const { container } = renderIntl(<StatusBadge kind="verdict" value="CONFORMING" />);
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.dataset.family).toBe('ok');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge).toHaveTextContent('Conforming');
  });

  it("applies the caller's sizing to the badge itself (no wrapper)", () => {
    const { container } = renderIntl(
      <StatusBadge kind="verdict" value="CONFORMING" className="h-[32px] px-[12px]" />,
    );
    const badge = container.firstElementChild as HTMLElement;
    expect(badge.dataset.family).toBe('ok');
    expect(badge).toHaveClass('h-[32px]', 'px-[12px]');
    expect(badge).not.toHaveClass('h-[22px]');
  });
});

describe('EvidenceBadge', () => {
  it.each([
    ['DECLARED', 'Declared'],
    ['LAB_SIGNED', 'Lab-signed'],
    ['QA_DECIDED', 'QA-decided'],
    ['SYNTHETIC', 'Synthetic'],
  ] as const)('%s → %s with an icon', (kind, label) => {
    const { container } = renderIntl(<EvidenceBadge kind={kind} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

describe('Readout', () => {
  it('renders label, value, unit and an optional leader', () => {
    const { container } = renderIntl(
      <Readout label="IN" value="179.500" unit="kg" size="lg" leader />,
    );
    expect(screen.getByText('IN')).toBeInTheDocument();
    expect(screen.getByText('179.500')).toHaveClass('tnum');
    expect(screen.getByText('kg')).toBeInTheDocument();
    expect(container.querySelector('svg circle')).not.toBeNull();
  });
});
