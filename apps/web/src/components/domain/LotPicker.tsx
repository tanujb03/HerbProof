'use client';

// LotPicker (screens 10–15): a combobox over lots the caller has already narrowed to usable ones
// (ACTIVE, held by the active org: R1, R6). Each option: lot code (mono) · common name + botanical
// name · quantity. Search matches the code and the names. `exclude` hides lots already chosen.
import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { fieldClasses } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatKg } from '@/lib/format/qty';
import { cn } from '@/lib/utils';

import type { LotView } from '@herbproof/shared';

export interface LotPickerProps {
  lots: readonly LotView[];
  value: string | null;
  onChange: (lot: LotView) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  exclude?: readonly string[];
  loading?: boolean;
  className?: string;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-label'?: string;
}

export const lotName = (l: Pick<LotView, 'material'>) =>
  l.material.commonNames[0] ?? l.material.botanicalName;

export function LotPicker({
  lots,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  exclude = [],
  loading = false,
  className,
  ...a11y
}: LotPickerProps) {
  const [open, setOpen] = useState(false);
  const options = lots.filter((l) => l.id === value || !exclude.includes(l.id));
  const selected = lots.find((l) => l.id === value) ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          {...a11y}
          className={cn(
            fieldClasses,
            'flex h-[36px] items-center justify-between gap-[8px] text-left pointer-coarse:h-[44px]',
            !selected && 'text-fg-muted',
            className,
          )}
        >
          {selected ? (
            <span className="flex min-w-0 items-baseline gap-[8px]">
              <span className="font-mono text-[12px] text-fg">{selected.code}</span>
              <span className="truncate text-text-sm text-fg-muted">{lotName(selected)}</span>
            </span>
          ) : (
            <span className="truncate">{placeholder}</span>
          )}
          <ChevronsUpDown aria-hidden className="size-[14px] shrink-0 text-fg-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] border border-border bg-bg-card p-0">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{loading ? '…' : emptyText}</CommandEmpty>
            {options.length > 0 && (
              <CommandGroup>
                {options.map((l) => (
                  <CommandItem
                    key={l.id}
                    value={l.id}
                    keywords={[l.code ?? '', l.material.botanicalName, ...l.material.commonNames]}
                    onSelect={() => {
                      onChange(l);
                      setOpen(false);
                    }}
                  >
                    <Check
                      aria-hidden
                      className={cn('size-[14px]', l.id === value ? 'opacity-100' : 'opacity-0')}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-mono text-[12px] text-fg">{l.code}</span>
                      <span className="truncate text-text-xs text-fg-muted">
                        {lotName(l)} · <i>{l.material.botanicalName}</i>
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-fg-muted tnum">
                      {formatKg(l.qtyG)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
