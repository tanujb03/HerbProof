// "To submit" checklist (screen 08, reused by Operations 10–12): each requirement with a check
// (met, ok colour) or an empty circle (not yet). Status is icon + text, and the met state is also
// announced (sr-only).
import { Check, Circle } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface ChecklistItem {
  key: string;
  label: string;
  done: boolean;
}

export function ChecklistCard({
  title,
  items,
  doneLabel,
  className,
}: {
  title: string;
  items: readonly ChecklistItem[];
  /** Announced after a met requirement (e.g. "done"). */
  doneLabel: string;
  className?: string;
}) {
  return (
    <Card className={className}>
      <p className="mb-[8px] text-text-sm font-medium text-fg">{title}</p>
      <ul className="flex flex-col gap-[6px]">
        {items.map((it) => (
          <li
            key={it.key}
            data-done={it.done}
            className={cn(
              'flex items-center gap-[8px] text-text-sm',
              it.done ? 'text-fg' : 'text-fg-muted',
            )}
          >
            {it.done ? (
              <Check aria-hidden className="size-[16px] shrink-0 text-ok-fg" />
            ) : (
              <Circle aria-hidden className="size-[16px] shrink-0" />
            )}
            {it.label}
            {it.done && <span className="sr-only">{doneLabel}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
