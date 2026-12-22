'use client';

// Command palette (P51, DS §9.17): cmdk in a dialog, 640 px wide, 20vh from the top; a 48 px input
// (text-md); groups with mono labels; items with an icon, a label and a mono 11 keycap shortcut.
// Titles and placeholders come from the caller (translated); no strings here.
// MI-27: the overlay fades (120 ms); the panel scales .98 → 1 and rises from −8 px (180 ms); the
// highlighted item's 2 px lime bar slides between items (120 ms). Reduced motion → instant.
import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import * as React from 'react';

import { SlidingIndicator } from '@/components/motion/SlidingIndicator';
import { cn } from '@/lib/utils';

function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn('flex size-full flex-col overflow-hidden bg-bg-card text-fg', className)}
      {...props}
    />
  );
}

function CommandDialog({
  title,
  description,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & { title: string; description: string }) {
  return (
    <DialogPrimitive.Root {...props}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px] duration-[var(--dur-1)] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Content
          data-slot="command-dialog"
          className="fixed left-1/2 top-[20vh] z-50 w-[calc(100%-2rem)] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-bg-card shadow-3 duration-[var(--dur-2)] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-[0.98] data-open:slide-in-from-top-2"
        >
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {description}
          </DialogPrimitive.Description>
          <Command>{children}</Command>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div
      data-slot="command-input-wrapper"
      className="flex h-[48px] items-center gap-[10px] border-b border-divider px-[16px]"
    >
      <Search aria-hidden className="size-[18px] shrink-0 text-fg-muted" />
      <CommandPrimitive.Input
        data-slot="command-input"
        className={cn(
          'h-full w-full bg-transparent text-text-md text-fg placeholder:text-fg-muted/70 focus-visible:outline-none',
          className,
        )}
        {...props}
      />
    </div>
  );
}

function CommandList({
  className,
  children,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  const [ready, setReady] = React.useState(false);
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      data-indicator={ready ? 'ready' : undefined}
      className={cn(
        'group/cmdlist relative max-h-[400px] overflow-y-auto overflow-x-hidden p-[6px]',
        className,
      )}
      {...props}
    >
      {children}
      <SlidingIndicator
        selector='[cmdk-item][data-selected="true"]'
        axis="y"
        inset={8}
        speed="fast"
        onReadyChange={setReady}
      />
    </CommandPrimitive.List>
  );
}

function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className="py-[24px] text-center text-text-sm text-fg-muted"
      {...props}
    />
  );
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        'overflow-hidden p-[4px] [&_[cmdk-group-heading]]:px-[8px] [&_[cmdk-group-heading]]:py-[6px] [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-text-2xs [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.08em] [&_[cmdk-group-heading]]:text-fg-muted',
        className,
      )}
      {...props}
    />
  );
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn('-mx-[6px] my-[4px] h-px bg-divider', className)}
      {...props}
    />
  );
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        'relative flex h-[40px] cursor-default select-none items-center gap-[10px] rounded-md px-[10px] text-text-base text-fg data-[disabled=true]:pointer-events-none data-[selected=true]:bg-bg-subtle data-[disabled=true]:opacity-50 [&_svg]:size-[16px] [&_svg]:shrink-0 [&_svg]:text-fg-muted',
        // The highlighted item's 2 px lime bar (DS §9.17): static until the sliding bar (MI-27) is placed.
        'before:absolute before:inset-y-[8px] before:left-0 before:w-[2px] before:rounded-pill before:bg-lime before:opacity-0 data-[selected=true]:before:opacity-100 group-data-[indicator=ready]/cmdlist:before:hidden',
        className,
      )}
      {...props}
    />
  );
}

function CommandShortcut({ className, ...props }: React.ComponentProps<'kbd'>) {
  return (
    <kbd
      data-slot="command-shortcut"
      className={cn(
        'ml-auto rounded-sm border border-border px-[6px] py-[2px] font-mono text-text-2xs text-fg-muted',
        className,
      )}
      {...props}
    />
  );
}

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
