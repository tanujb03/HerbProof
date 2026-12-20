import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fadeDelay } from './FadeUp';
import { NumberRoll } from './NumberRoll';
import { SCRAMBLE_CHARSET, Scramble, scrambleFrame } from './Scramble';

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock('./useReducedMotion', () => ({ useReducedMotion: () => reduced.value }));

describe('scrambleFrame', () => {
  it('resolves left → right and ends on the exact text', () => {
    const text = 'LOT-2026-000123';
    expect(scrambleFrame(text, 400)).toBe(text);
    const mid = scrambleFrame(text, 200);
    expect(mid.length).toBe(text.length); // fixed width
    expect(mid.slice(0, 3)).toBe('LOT'); // early chars resolved
    expect(mid.slice(-3)).not.toBe('123'); // late chars still flipping
    for (const ch of mid) expect(SCRAMBLE_CHARSET.includes(ch) || /[a-z]/i.test(ch)).toBe(true);
  });

  it('keeps separators fixed', () => {
    expect(scrambleFrame('AB-CD', 0)[2]).toBe('-');
  });
});

describe('Scramble', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    reduced.value = false;
  });

  it('ends on the final text after 400 ms; screen readers always get the final text', () => {
    render(<Scramble text="PWD-01B" />);
    expect(screen.getByText('PWD-01B', { selector: '.sr-only' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getAllByText('PWD-01B')).toHaveLength(2);
  });

  it('reduced motion: the final text at once', () => {
    reduced.value = true;
    render(<Scramble text="AGG-01" />);
    expect(screen.getAllByText('AGG-01')).toHaveLength(2);
  });
});

describe('NumberRoll', () => {
  afterEach(() => {
    reduced.value = false;
  });

  it('shows the exact value on first render and after a change settles', async () => {
    const { rerender } = render(<NumberRoll value="178.000" />);
    expect(screen.getAllByText('178.000')).toHaveLength(2);
    rerender(<NumberRoll value="180.000" />);
    expect(screen.getByText('180.000', { selector: '.sr-only' })).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(screen.getAllByText('180.000')).toHaveLength(2);
    });
  });

  it('reduced motion: jumps straight to the new value', () => {
    reduced.value = true;
    const { rerender } = render(<NumberRoll value="1.500" />);
    rerender(<NumberRoll value="2.250" />);
    expect(screen.getAllByText('2.250')).toHaveLength(2);
  });
});

describe('FadeUp', () => {
  it('staggers 30 ms per group, capped at 5 groups', () => {
    expect(fadeDelay(0)).toBe(0);
    expect(fadeDelay(1)).toBeCloseTo(0.03);
    expect(fadeDelay(4)).toBeCloseTo(0.12);
    expect(fadeDelay(9)).toBeCloseTo(0.12);
  });
});
