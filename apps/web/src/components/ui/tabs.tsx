'use client';

// Tabs (P51, DS §9.13): text-sm 500 muted; the active tab is ink with a 2 px lime underline. Height 40,
// gap 24. Optional count badge (mono 11 in a subtle pill). MI-17: the lime bar slides and resizes to
// the new tab (240 ms --ease-in-out) and the panel fades/shifts 6 px; reduced motion → instant. Until
// the sliding bar is measured, each active trigger draws its own static underline.
import { Tabs as TabsPrimitive } from 'radix-ui';
import * as React from 'react';

import { SlidingIndicator } from '@/components/motion/SlidingIndicator';
import { cn } from '@/lib/utils';

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn('flex flex-col gap-[16px]', className)}
      {...props}
    />
  );
}

function TabsList({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  const [ready, setReady] = React.useState(false);
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-indicator={ready ? 'ready' : undefined}
      className={cn(
        // A list that scrolls sideways hides its scrollbar: a visible one would eat into the 40 px
        // row and push the underline onto the label.
        'group/tabs-list relative inline-flex h-[40px] items-stretch gap-[24px] border-b border-divider [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      {...props}
    >
      {children}
      <SlidingIndicator
        selector='[role="tab"][data-state="active"]'
        axis="x"
        onReadyChange={setReady}
      />
    </TabsPrimitive.List>
  );
}

function TabsTrigger({
  className,
  count,
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> & { count?: number }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        'relative -mb-px inline-flex items-center gap-[6px] whitespace-nowrap text-text-sm font-medium text-fg-muted transition-colors duration-[var(--dur-1)] hover:text-fg disabled:pointer-events-none disabled:opacity-50',
        'after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-lime after:opacity-0 data-active:text-fg data-active:after:opacity-100 group-data-[indicator=ready]/tabs-list:after:hidden',
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined && (
        <span className="rounded-pill bg-bg-subtle px-[6px] font-mono text-text-2xs text-fg-muted">
          {count}
        </span>
      )}
    </TabsPrimitive.Trigger>
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn('panel-in flex-1 text-text-sm', className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
