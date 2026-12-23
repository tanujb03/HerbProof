'use client';

// Material combobox (screens 07, 08): a trigger button that opens a searchable list of the global
// catalog (`material.search`, 250 ms debounce). Each option shows the common name (500) + the
// botanical name in italics + the plant part. `pinned` ids (e.g. recently used) are listed first.
// `allLabel` adds a "clear" option at the top (filters); forms omit it.
import { Check, ChevronsUpDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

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
import { useApiQuery } from '@/lib/api/hooks';
import { cn } from '@/lib/utils';

import type { MaterialDTO } from '@herbproof/shared';

export interface MaterialComboboxProps {
  value: string | null;
  onChange: (id: string | null, material: MaterialDTO | null) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  allLabel?: string;
  pinned?: readonly string[];
  pinnedLabel?: string;
  /** Shown on the trigger before the list has loaded (e.g. from a saved draft). */
  selectedLabel?: string | null;
  className?: string;
  id?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

export const materialLabel = (m: Pick<MaterialDTO, 'commonNames' | 'botanicalName'>) =>
  m.commonNames[0] ?? m.botanicalName;

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => {
      setV(value);
    }, ms);
    return () => {
      clearTimeout(id);
    };
  }, [value, ms]);
  return v;
}

export function MaterialCombobox({
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyText,
  allLabel,
  pinned = [],
  pinnedLabel,
  selectedLabel,
  className,
  ...a11y
}: MaterialComboboxProps) {
  const tPart = useTranslations('lots.part');
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const debounced = useDebounced(q, 250);
  const list = useApiQuery('material.search', { q: debounced }, { staleTime: 300_000 });
  const items = list.data?.items ?? [];
  const selected = items.find((m) => m.id === value) ?? null;
  const triggerText = selected
    ? materialLabel(selected)
    : value
      ? (selectedLabel ?? placeholder)
      : (allLabel ?? placeholder);
  const first = items.filter((m) => pinned.includes(m.id));
  const rest = items.filter((m) => !pinned.includes(m.id));

  const option = (m: MaterialDTO) => (
    <CommandItem
      key={m.id}
      value={m.id}
      keywords={[m.botanicalName, ...m.commonNames]}
      onSelect={() => {
        onChange(m.id, m);
        setOpen(false);
      }}
    >
      <Check
        aria-hidden
        className={cn('size-[14px]', m.id === value ? 'opacity-100' : 'opacity-0')}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-text-sm font-medium">{materialLabel(m)}</span>
        <span className="truncate text-text-xs text-fg-muted">
          <i>{m.botanicalName}</i> · {tPart(m.plantPart)}
        </span>
      </span>
    </CommandItem>
  );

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
            !value && 'text-fg-muted',
            className,
          )}
        >
          <span className="truncate">{triggerText}</span>
          <ChevronsUpDown aria-hidden className="size-[14px] shrink-0 text-fg-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[320px] border border-border bg-bg-card p-0">
        <Command shouldFilter={false}>
          <CommandInput value={q} onValueChange={setQ} placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{list.isPending ? '…' : emptyText}</CommandEmpty>
            {allLabel && (
              <CommandGroup>
                <CommandItem
                  value="__all"
                  onSelect={() => {
                    onChange(null, null);
                    setOpen(false);
                  }}
                >
                  <Check
                    aria-hidden
                    className={cn('size-[14px]', value ? 'opacity-0' : 'opacity-100')}
                  />
                  {allLabel}
                </CommandItem>
              </CommandGroup>
            )}
            {first.length > 0 && (
              <CommandGroup heading={pinnedLabel}>{first.map(option)}</CommandGroup>
            )}
            {rest.length > 0 && <CommandGroup>{rest.map(option)}</CommandGroup>}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
