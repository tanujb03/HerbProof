import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SPECKS } from './Achievement';
import { CATALOGUE } from './catalogue';
import { Dwell } from './Dwell';
import { fadeDelay } from './FadeUp';
import { FocusIn } from './FocusIn';
import { cursorTravelMs, curvePoint } from './GhostCursor';
import { GlitchSwap } from './GlitchSwap';
import { magnetOffset } from './Magnetic';
import { lensStep, RIM_MAX } from './MagnifierLens';
import { NumberRoll } from './NumberRoll';
import { pathDrawDoneMs } from './PathDraw';
import { pulsePhase } from './Pulse';
import { useReadyPulse } from './ReadyPulse';
import { SaveReadout } from './SaveReadout';
import { SCRAMBLE_CHARSET, Scramble, scrambleFrame } from './Scramble';
import { balanceSegmentClip, SettleSheen, useSettle } from './Settle';
import { ShakeOnError } from './ShakeOnError';
import { SkeletonSwap } from './SkeletonSwap';
import { indicatorTransform } from './SlidingIndicator';
import { clickRate } from './sound';
import { revealRadius, revealTheme } from './themeReveal';

import type * as Config from './config';

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock('./config', async (orig) => ({
  ...(await orig<typeof Config>()),
  useReducedMotion: () => reduced.value,
}));

afterEach(() => {
  reduced.value = false;
  vi.useRealTimers();
});

describe('catalogue', () => {
  it('lists MI-01 … MI-33 once each, in order, each with a primitive and a fallback', () => {
    expect(CATALOGUE.map((e) => e.id)).toEqual(
      Array.from({ length: 33 }, (_, i) => `MI-${String(i + 1).padStart(2, '0')}`),
    );
    for (const e of CATALOGUE) {
      expect(e.primitive.length).toBeGreaterThan(0);
      expect(e.reduced.length).toBeGreaterThan(0);
    }
  });
});

describe('MI-01 scrambleFrame', () => {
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

describe('MI-01 Scramble', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('scrambles on first view; screen readers get the final text; ends on the plain text', () => {
    render(<Scramble text="PWD-01B" />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('PWD-01B', { selector: '.sr-only' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getAllByText('PWD-01B')).toHaveLength(1);
    expect(document.querySelector('.sr-only')).toBeNull();
  });

  it('"change" never scrambles on load, only on a new value', () => {
    const { rerender } = render(<Scramble text="Active" trigger="change" />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(document.querySelector('[aria-hidden]')).toBeNull();
    rerender(<Scramble text="Quarantined" trigger="change" />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('Quarantined', { selector: '.sr-only' })).toBeInTheDocument();
  });

  it('reduced motion: the final text at once', () => {
    reduced.value = true;
    const { rerender } = render(<Scramble text="AGG-01" />);
    rerender(<Scramble text="AGG-02" />);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(screen.getAllByText('AGG-02')).toHaveLength(1);
  });
});

describe('MI-02 NumberRoll', () => {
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

describe('MI-03 FocusIn', () => {
  it('reads the sentence once and staggers the words', () => {
    render(<FocusIn as="h1" text="Lots in the vault" />);
    expect(screen.getByRole('heading', { name: 'Lots in the vault' })).toBeInTheDocument();
    const words = document.querySelectorAll<HTMLElement>('.focus-in-word');
    expect(words).toHaveLength(4);
    expect(words[3]?.style.getPropertyValue('--i')).toBe('3');
  });
});

describe('MI-05 magnetOffset', () => {
  it('pulls up to 6 px toward the pointer, nothing beyond 80 px from the edge', () => {
    expect(magnetOffset(100 + 81, 0, 100, 20)).toEqual({ x: 0, y: 0 });
    const touching = magnetOffset(100, 0, 100, 20);
    expect(touching.x).toBeCloseTo(6);
    const half = magnetOffset(140, 0, 100, 20);
    expect(half.x).toBeCloseTo(3);
    expect(magnetOffset(-140, 0, 100, 20).x).toBeCloseTo(-3);
  });
});

describe('MI-11 GlitchSwap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('glitches only on a live change, for 160 ms', () => {
    const { rerender } = render(<GlitchSwap value="ACTIVE">Active</GlitchSwap>);
    expect(document.querySelectorAll('.glitch-slice')).toHaveLength(0);
    rerender(<GlitchSwap value="QUARANTINED">Quarantined</GlitchSwap>);
    expect(document.querySelectorAll('.glitch-slice')).toHaveLength(2);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(document.querySelectorAll('.glitch-slice')).toHaveLength(0);
  });

  it('reduced motion: colour swap only', () => {
    reduced.value = true;
    const { rerender } = render(<GlitchSwap value="A">A</GlitchSwap>);
    rerender(<GlitchSwap value="B">B</GlitchSwap>);
    expect(document.querySelectorAll('.glitch-slice')).toHaveLength(0);
  });
});

function SettleHarness({ balanced }: { balanced: boolean }) {
  const play = useSettle(balanced);
  return <SettleSheen play={play} />;
}

describe('MI-12 settle', () => {
  it('sweeps once when it becomes balanced, never on load', () => {
    const { rerender } = render(<SettleHarness balanced />);
    expect(screen.queryByTestId('settle-sheen')).toBeNull();
    rerender(<SettleHarness balanced={false} />);
    rerender(<SettleHarness balanced />);
    expect(screen.getByTestId('settle-sheen')).toBeInTheDocument();
  });

  it('clips a full-width segment to its span', () => {
    expect(balanceSegmentClip(20, 65)).toBe('inset(0 35.000% 0 20.000%)');
    expect(balanceSegmentClip(0, 100)).toBe('inset(0 0.000% 0 0.000%)');
  });
});

function PulseHarness({ ready }: { ready: boolean }) {
  return <button className={useReadyPulse(ready)}>Decide</button>;
}

describe('MI-13 ready pulse', () => {
  it('pulses when it becomes ready, not when it loads ready', () => {
    const { rerender } = render(<PulseHarness ready />);
    expect(screen.getByRole('button')).not.toHaveClass('ready-pulse');
    rerender(<PulseHarness ready={false} />);
    rerender(<PulseHarness ready />);
    expect(screen.getByRole('button')).toHaveClass('ready-pulse');
  });
});

describe('MI-14 SaveReadout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  const labels = {
    savingLabel: 'SAVING…',
    savedLabel: 'SAVED · 10:42',
    failedLabel: 'NOT SAVED · RETRY',
  };

  it('types its dots every 300 ms while saving', () => {
    render(<SaveReadout state="saving" {...labels} />);
    const dots = () => document.querySelector('[aria-hidden] .inline-block')?.textContent;
    const before = dots();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(dots()).not.toBe(before);
    expect(screen.getByText('SAVING…', { selector: '.sr-only' })).toBeInTheDocument();
  });

  it('fades the saved stamp to muted after 2 s', () => {
    const { container } = render(<SaveReadout state="saved" {...labels} />);
    expect(container.querySelector('[data-muted]')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(container.querySelector('[data-muted]')).not.toBeNull();
  });

  it('a second save with the same stamp gets its own highlight', () => {
    const { container, rerender } = render(<SaveReadout state="saved" {...labels} />);
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(container.querySelector('[data-muted]')).not.toBeNull();
    rerender(<SaveReadout state="saving" {...labels} />);
    rerender(<SaveReadout state="saved" {...labels} />);
    expect(container.querySelector('[data-muted]')).toBeNull();
  });

  it('errors offer a retry', () => {
    const onRetry = vi.fn();
    render(<SaveReadout state="error" onRetry={onRetry} {...labels} />);
    fireEvent.click(screen.getByRole('button', { name: 'NOT SAVED · RETRY' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

function ShakeHarness() {
  const [error, setError] = useState<string | null>(null);
  return (
    <ShakeOnError error={error}>
      <input
        aria-label="Qty"
        onChange={(e) => {
          setError(e.target.value === 'x' ? 'Not a number.' : null);
        }}
      />
    </ShakeOnError>
  );
}

describe('MI-16 ShakeOnError', () => {
  it('shakes on a new error without remounting the field', () => {
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });
    render(<ShakeHarness />);
    expect(animate).not.toHaveBeenCalled();
    const input = screen.getByRole('textbox', { name: 'Qty' });
    input.focus();
    fireEvent.change(input, { target: { value: 'x' } });
    expect(animate).toHaveBeenCalledOnce();
    expect(input).toHaveFocus();
    // @ts-expect-error -- remove the test stub
    delete HTMLElement.prototype.animate;
  });
});

describe('MI-17 / MI-27 indicator', () => {
  it('covers the item with a translated, scaled 100 px bar', () => {
    const box = { x: 40, y: 0, w: 72, h: 40 };
    expect(indicatorTransform('x', box)).toBe('translate(40px, 38px) scaleX(0.72)');
    expect(indicatorTransform('y', { x: 10, y: 50, w: 600, h: 40 }, 8)).toBe(
      'translate(10px, 58px) scaleY(0.24)',
    );
  });
});

describe('MI-21 achievement specks', () => {
  it('bursts 6 specks 24 px out', () => {
    expect(SPECKS).toHaveLength(6);
    for (const s of SPECKS) expect(Math.round(Math.hypot(s.dx, s.dy))).toBe(24);
  });
});

describe('MI-22 pulse phase', () => {
  it('is stable per id and within one 1.6 s loop', () => {
    expect(pulsePhase(':r1:')).toBe(pulsePhase(':r1:'));
    for (const id of [':r1:', ':r2:', ':rq:', 'x']) {
      expect(pulsePhase(id)).toBeGreaterThanOrEqual(0);
      expect(pulsePhase(id)).toBeLessThan(1600);
    }
    expect(new Set([':r1:', ':r2:', ':r3:', ':r4:'].map(pulsePhase)).size).toBeGreaterThan(1);
  });
});

describe('MI-23 path draw timing', () => {
  it('finishes after the last edge (300 ms each, 120 ms apart)', () => {
    expect(pathDrawDoneMs(0)).toBe(0);
    expect(pathDrawDoneMs(1)).toBe(300);
    expect(pathDrawDoneMs(4)).toBe(660);
  });
});

describe('MI-24 ghost cursor', () => {
  it('travels 280–600 ms by distance on a curve that ends on target', () => {
    expect(cursorTravelMs(0)).toBe(280);
    expect(cursorTravelMs(5000)).toBe(600);
    const a = { x: 0, y: 0 };
    const b = { x: 400, y: 200 };
    expect(curvePoint(a, b, 0)).toEqual(a);
    expect(curvePoint(a, b, 1)).toEqual(b);
    const mid = curvePoint(a, b, 0.5);
    expect(mid.x).not.toBe(200); // bowed, not a straight line
  });
});

describe('MI-26 SkeletonSwap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('cross-fades skeleton → content when data arrives', () => {
    const { rerender } = render(
      <SkeletonSwap loading skeleton={<span>skeleton</span>}>
        <span>rows</span>
      </SkeletonSwap>,
    );
    expect(screen.queryByText('rows')).toBeNull();
    rerender(
      <SkeletonSwap loading={false} skeleton={<span>skeleton</span>}>
        <span>rows</span>
      </SkeletonSwap>,
    );
    expect(screen.getByText('rows').parentElement).toHaveClass('content-in');
    expect(screen.getByText('skeleton').parentElement).toHaveClass('skeleton-out');
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.queryByText('skeleton')).toBeNull();
  });

  it('reduced motion: instant swap', () => {
    reduced.value = true;
    const { rerender } = render(
      <SkeletonSwap loading skeleton={<span>skeleton</span>}>
        <span>rows</span>
      </SkeletonSwap>,
    );
    rerender(
      <SkeletonSwap loading={false} skeleton={<span>skeleton</span>}>
        <span>rows</span>
      </SkeletonSwap>,
    );
    expect(screen.queryByText('skeleton')).toBeNull();
    expect(screen.getByText('rows').parentElement).not.toHaveClass('content-in');
  });
});

describe('MI-29 lens', () => {
  it('lerps toward the pointer and never scales the rim past 1.06', () => {
    let p = { x: 0, y: 0, rim: 1 };
    p = lensStep(p, { x: 1000, y: 0 });
    expect(p.x).toBeCloseTo(140);
    for (let i = 0; i < 20; i++) p = lensStep(p, { x: 1000, y: 0 });
    expect(p.rim).toBeLessThanOrEqual(RIM_MAX);
    for (let i = 0; i < 200; i++) p = lensStep(p, { x: 1000, y: 0 });
    expect(p.x).toBeCloseTo(1000, 0);
    expect(p.rim).toBeCloseTo(1, 2);
  });
});

describe('MI-30 click', () => {
  it('plays open at 1.0 and close at 0.85, ±3%', () => {
    expect(clickRate('open', 0.5)).toBeCloseTo(1);
    expect(clickRate('close', 0.5)).toBeCloseTo(0.85);
    expect(clickRate('open', 1)).toBeCloseTo(1.03);
    expect(clickRate('close', 0)).toBeCloseTo(0.85 * 0.97);
  });
});

describe('MI-31 Dwell', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('appears after 6 s without input; any input hides it', () => {
    render(
      <Dwell>
        <span>root sketch</span>
      </Dwell>,
    );
    act(() => {
      vi.advanceTimersByTime(5900);
    });
    expect(screen.queryByText('root sketch')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByText('root sketch')).toBeInTheDocument();
    act(() => {
      fireEvent.pointerMove(window);
    });
    expect(screen.queryByText('root sketch')).toBeNull();
  });

  it('reduced motion: off', () => {
    reduced.value = true;
    render(
      <Dwell>
        <span>root sketch</span>
      </Dwell>,
    );
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(screen.queryByText('root sketch')).toBeNull();
  });
});

describe('MI-32 theme reveal', () => {
  it('covers the viewport from the origin', () => {
    expect(revealRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
    expect(revealRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
  });

  it('reduced: applies at once; without View Transitions: a colour cross-fade', () => {
    const apply = vi.fn();
    revealTheme(apply, { reduced: true });
    expect(apply).toHaveBeenCalledOnce();
    vi.useFakeTimers();
    revealTheme(apply);
    expect(apply).toHaveBeenCalledTimes(2);
    expect(document.documentElement).toHaveClass('theme-fade');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(document.documentElement).not.toHaveClass('theme-fade');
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
