import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MotionPreference } from './config';
import { STAMP_LAND_MS, SignatureStroke, VerdictStamp } from './VerdictStamp';

const thud = vi.hoisted(() => vi.fn());
vi.mock('./sound', () => ({ soundThud: thud }));

afterEach(() => {
  thud.mockReset();
  vi.useRealTimers();
});

describe('MI-33 verdict stamp', () => {
  it('on load it is simply there: no animation, no thud', () => {
    vi.useFakeTimers();
    const { container } = render(
      <>
        <SignatureStroke />
        <VerdictStamp verdict="SIGNED" label="Signed" />
      </>,
    );
    const stamp = screen.getByTestId('verdict-stamp');
    expect(stamp).toHaveTextContent('Signed');
    expect(stamp).toHaveAttribute('data-play', 'false');
    expect(stamp.className).toMatch(/verdict-stamp/);
    expect(container.querySelector('.signature-draw')).toBeNull();
    vi.advanceTimersByTime(2_000);
    expect(thud).not.toHaveBeenCalled();
  });

  it('after the server confirms: the line draws, the stamp lands, one thud as it lands', () => {
    vi.useFakeTimers();
    const { container } = render(
      <>
        <SignatureStroke play />
        <VerdictStamp verdict="REJECTED" label="Rejected" play />
      </>,
    );
    expect(container.querySelector('.signature-draw')).not.toBeNull();
    const stamp = screen.getByTestId('verdict-stamp');
    expect(stamp).toHaveAttribute('data-play', 'true');
    expect(stamp.className).toMatch(/text-bad-fg/);
    vi.advanceTimersByTime(STAMP_LAND_MS - 1);
    expect(thud).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(thud).toHaveBeenCalledOnce();
  });

  it('reduced motion: the stamp appears without movement (the thud is sound, not motion)', () => {
    vi.useFakeTimers();
    render(
      <MotionPreference reduce>
        <VerdictStamp verdict="RELEASED" label="Released" play />
      </MotionPreference>,
    );
    expect(screen.getByTestId('verdict-stamp')).toHaveAttribute('data-play', 'false');
    vi.advanceTimersByTime(0);
    expect(thud).toHaveBeenCalledOnce();
  });

  it('colours: signed and released are ok, rejected and recalled are bad', () => {
    render(
      <>
        <VerdictStamp verdict="SIGNED" label="a" />
        <VerdictStamp verdict="RELEASED" label="b" />
        <VerdictStamp verdict="RECALLED" label="c" />
      </>,
    );
    const [s, r, c] = screen.getAllByTestId('verdict-stamp');
    expect(s?.className).toMatch(/text-ok-fg/);
    expect(r?.className).toMatch(/text-ok-fg/);
    expect(c?.className).toMatch(/text-bad-fg/);
  });
});
