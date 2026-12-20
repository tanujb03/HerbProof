// Button (P51, DS §9.1). Variants primary | accent | secondary | ghost | danger | link; sizes
// sm 28 · md 36 · lg 44 · icon 36. Press scales to .98 (MI-07). `loading` swaps the leading icon for a
// spinner, keeps the label and sets aria-busy. `arrow` (showcase accent CTAs) adds a → that nudges
// 4 px on hover (MI-06). Focus uses the global lime ring (tokens.css). Tokens only.
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { Slot } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'group/button inline-flex shrink-0 select-none items-center justify-center gap-[8px] whitespace-nowrap rounded-md border border-transparent font-medium transition-[background-color,color,transform] duration-[var(--dur-1)] ease-[var(--ease-out)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-fg text-bg-canvas hover:bg-fg/85',
        accent: 'bg-lime text-ink hover:bg-lime-hover',
        secondary: 'border-border bg-bg-card text-fg hover:bg-bg-subtle',
        ghost: 'bg-transparent text-fg hover:bg-bg-subtle',
        danger: 'bg-saffron text-ink hover:bg-saffron-hover',
        link: 'h-auto rounded-none px-0 text-fg underline decoration-1 underline-offset-[3px] hover:decoration-lime hover:decoration-2 active:scale-100',
      },
      size: {
        sm: 'h-[28px] px-[12px] text-text-xs [&_svg]:size-[14px]',
        md: 'h-[36px] px-[14px] text-text-base [&_svg]:size-[16px]',
        lg: 'h-[44px] px-[18px] text-text-md [&_svg]:size-[18px]',
        icon: 'size-[36px] p-0 [&_svg]:size-[18px]',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** Leading icon (replaced by the spinner while loading). */
  icon?: React.ReactNode;
  /** Showcase accent CTA: a trailing → that nudges 4 px on hover. */
  arrow?: boolean;
}

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  icon,
  arrow = false,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? 'primary'}
      className={cn(buttonVariants({ variant, size }), className)}
      aria-busy={loading || undefined}
      disabled={disabled ?? loading}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? (
            <Loader2 aria-hidden className="animate-spin [animation-duration:0.8s]" />
          ) : (
            icon
          )}
          {children}
          {arrow && (
            <span
              aria-hidden
              className="transition-transform duration-[var(--dur-2)] ease-[var(--ease-out)] group-hover/button:translate-x-[4px]"
            >
              →
            </span>
          )}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
