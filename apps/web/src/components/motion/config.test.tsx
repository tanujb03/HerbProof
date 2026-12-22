import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { exitMs, MotionPreference, useReducedMotion } from './config';

function Probe() {
  return <span>{useReducedMotion() ? 'reduced' : 'full'}</span>;
}

describe('motion config', () => {
  it('one gate: the OS preference (off in jsdom) or a forced subtree', () => {
    render(
      <>
        <Probe />
        <MotionPreference reduce>
          <Probe />
        </MotionPreference>
      </>,
    );
    expect(screen.getByText('full')).toBeInTheDocument();
    const forced = screen.getByText('reduced');
    expect(forced.closest('[data-motion]')).toHaveAttribute('data-motion', 'reduce');
  });

  it('exits run at 60–70% of the enter (rule 1)', () => {
    expect(exitMs(700)).toBe(455);
    expect(exitMs(240) / 240).toBeGreaterThanOrEqual(0.6);
  });
});
