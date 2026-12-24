'use client';

// PreviewRail (v1.3 density, screens 15–16): the sticky right rail of a master–detail list. Code
// (mono 20) + optional status, a one-line context, 5–7 mono key/value rows, an optional guidance
// note and 1–2 actions. It sticks under the top bar and never runs under the Copilot bar; the
// content cross-fades when the selection changes (MI-09). Same behaviour as the lots rail.
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { PreviewCrossfade } from '@/components/motion/RowHover';
import { Button } from '@/components/ui/button';

/** Copilot bar clearance below the rail: bottom 20 + bar 56 + gap 12 (shell §5). */
const COPILOT_CLEARANCE = 88;

export interface PreviewRow {
  label: string;
  value: ReactNode;
}

export function PreviewRail({
  id,
  top = 72,
  label,
  code,
  status,
  context,
  rows,
  note,
  actions,
  keysHint,
  onClose,
  closeLabel,
}: {
  /** Selected row id: the content cross-fades when it changes. */
  id: string;
  top?: number;
  label: string;
  code: string;
  status?: ReactNode;
  context?: ReactNode;
  rows: readonly PreviewRow[];
  note?: ReactNode;
  actions?: ReactNode;
  keysHint?: string;
  onClose?: () => void;
  closeLabel?: string;
}) {
  const railRef = useRef<HTMLElement>(null);
  const [maxHeight, setMaxHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = railRef.current;
        if (!el) return;
        const from = Math.max(el.getBoundingClientRect().top, top);
        const columnBottom = el.parentElement?.getBoundingClientRect().bottom ?? Infinity;
        const room = Math.min(window.innerHeight - from - COPILOT_CLEARANCE, columnBottom - from);
        setMaxHeight(Math.max(160, room));
      });
    };
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
    };
  }, [top]);

  return (
    <aside
      aria-label={label}
      ref={railRef}
      style={{ top, maxHeight }}
      className="sticky flex flex-col overflow-y-auto overscroll-contain rounded-md border border-border bg-bg-card p-[16px]"
    >
      <div className="mb-[10px] flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
          {label}
        </span>
        {onClose && (
          <Button size="icon" variant="ghost" aria-label={closeLabel} onClick={onClose}>
            <X aria-hidden />
          </Button>
        )}
      </div>
      <PreviewCrossfade id={id} className="flex flex-col gap-[14px]">
        <div className="flex flex-wrap items-center justify-between gap-[8px]">
          <p className="truncate font-mono text-[20px] font-medium leading-[24px] text-fg">
            {code}
          </p>
          {status}
        </div>
        {context && <p className="text-text-sm text-fg-muted">{context}</p>}
        <dl className="flex flex-col divide-y divide-divider border-y border-divider">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline justify-between gap-[12px] py-[6px]">
              <dt className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-fg-muted">
                {r.label}
              </dt>
              <dd className="tnum min-w-0 break-words text-right font-mono text-[12px] text-fg">
                {r.value}
              </dd>
            </div>
          ))}
        </dl>
        {note && (
          <p className="rounded-sm bg-bg-subtle px-[10px] py-[8px] text-text-xs text-fg-muted">
            {note}
          </p>
        )}
        {actions && <div className="flex gap-[8px] [&>*]:flex-1">{actions}</div>}
        {keysHint && <p className="text-center font-mono text-[10px] text-fg-muted">{keysHint}</p>}
      </PreviewCrossfade>
    </aside>
  );
}
