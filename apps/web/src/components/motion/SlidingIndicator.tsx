'use client';

// MI-17 Tab indicator and MI-27 palette highlight bar (DS §5.3): one bar that slides and resizes to
// the active item with transform only (translate + scale of a 100 px bar; never a width tween, rule
// 3). The base is 100 px, not 1 px: at 125 % display scaling a 1 px box snaps to 0.8 px before the
// scale applies, so a 1 px bar scaled by the width rendered ~20 % short.
// Tabs: 2 px lime under the active trigger, 240 ms --ease-in-out. Palette: 2 px lime on the left of
// the highlighted item, 120 ms. Render it anywhere inside the (position: relative) container: it
// measures against its own offsetParent (a parent's ref is not attached yet when a child's layout
// effect runs). It follows attribute changes (data-state / data-selected) and resizes.
// Reduced motion → instant.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

export interface IndicatorBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Length of the unscaled bar along its axis, in CSS px. */
export const INDICATOR_BASE = 100;

/** The transform for a 100 px bar covering `box` (exported for tests). */
export function indicatorTransform(axis: 'x' | 'y', box: IndicatorBox, inset = 0): string {
  return axis === 'x'
    ? `translate(${box.x}px, ${box.y + box.h - 2}px) scaleX(${Math.max(0, box.w) / INDICATOR_BASE})`
    : `translate(${box.x}px, ${box.y + inset}px) scaleY(${Math.max(0, box.h - inset * 2) / INDICATOR_BASE})`;
}

export function SlidingIndicator({
  selector,
  axis,
  inset = 0,
  speed = 'normal',
  onReadyChange,
  className,
}: {
  /** The active item inside the container, e.g. `[data-state="active"]`. */
  selector: string;
  /** x = a bar under the item (tabs); y = a bar on its left edge (palette). */
  axis: 'x' | 'y';
  /** y axis: px trimmed top and bottom (the palette bar is inset 8 px). */
  inset?: number;
  speed?: 'normal' | 'fast';
  /** Lets the container hide its static fallback bar once the sliding one is placed. */
  onReadyChange?: (ready: boolean) => void;
  className?: string;
}) {
  const self = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<IndicatorBox | null>(null);
  const [ready, setReady] = useState(false);
  const readyCb = useRef(onReadyChange);
  useLayoutEffect(() => {
    readyCb.current = onReadyChange;
  });

  const measure = useCallback(() => {
    const c = self.current?.offsetParent;
    const item = c?.querySelector<HTMLElement>(selector);
    if (!c || !item) {
      setBox(null);
      return;
    }
    const cr = c.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    setBox({
      x: r.left - cr.left + c.scrollLeft,
      y: r.top - cr.top + c.scrollTop,
      w: r.width,
      h: r.height,
    });
  }, [selector]);

  useLayoutEffect(() => {
    const c = self.current?.offsetParent;
    if (!c) return;
    measure();
    const mo = new MutationObserver(measure);
    mo.observe(c, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-state', 'data-selected', 'aria-selected'],
    });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(c);
    // Items change width when web fonts swap in (the label grows): watch them too.
    for (const child of Array.from(c.children)) if (child !== self.current) ro?.observe(child);
    // jsdom has no FontFaceSet; browsers do.
    if ('fonts' in document) void document.fonts.ready.then(measure);
    c.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    // Re-measure after an enter animation (e.g. the palette's zoom) settles: rects read mid-zoom.
    document.addEventListener('animationend', measure, true);
    return () => {
      mo.disconnect();
      ro?.disconnect();
      c.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      document.removeEventListener('animationend', measure, true);
    };
  }, [measure]);

  // Place first without a transition, then let later moves slide.
  useLayoutEffect(() => {
    if (!box || ready) return;
    const id = requestAnimationFrame(() => {
      setReady(true);
    });
    return () => {
      cancelAnimationFrame(id);
    };
  }, [box, ready]);

  const shown = ready && box !== null;
  useLayoutEffect(() => {
    readyCb.current?.(shown);
  }, [shown]);

  return (
    <span
      ref={self}
      aria-hidden
      data-testid="sliding-indicator"
      data-ready={shown}
      data-speed={speed}
      className={cn(
        'sliding-indicator bg-lime',
        axis === 'x' ? 'h-[2px] w-[100px]' : 'h-[100px] w-[2px] rounded-pill',
        className,
      )}
      style={box ? { transform: indicatorTransform(axis, box, inset) } : { opacity: 0 }}
    />
  );
}
