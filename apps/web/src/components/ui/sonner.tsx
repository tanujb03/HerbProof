'use client';

// Toasts (P51, DS §9.15): bottom-right, 360 px, ink background, cream text, radius 6, a 3 px status
// bar on the left (lime ok / saffron error / resin warning). 5 s; errors 8 s with "Copy error code"
// (see lib/toast.ts). Follows our theme hook, not next-themes. MI-20 motion (enter 16 px from the
// right, the status bar growing, a 200 ms exit) lives in styles/motion.css.
import { CircleCheck, Info, Loader2, OctagonX, TriangleAlert } from 'lucide-react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

import { useTheme } from '@/lib/theme/useTheme';

const bar = 'before:absolute before:inset-y-0 before:left-0 before:w-[3px]';

function Toaster(props: ToasterProps) {
  const { resolved } = useTheme();
  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      // Above the Copilot bar when it is on the page (--toast-bottom, globals.css), on every width.
      offset={{ bottom: 'var(--toast-bottom)', right: 24 }}
      mobileOffset={{ bottom: 'var(--toast-bottom)', right: 16, left: 16 }}
      duration={5000}
      icons={{
        success: <CircleCheck className="size-[16px] text-lime" />,
        info: <Info className="size-[16px] text-lime" />,
        warning: <TriangleAlert className="size-[16px] text-resin" />,
        error: <OctagonX className="size-[16px] text-saffron" />,
        loading: <Loader2 className="size-[16px] animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: `relative flex w-[360px] items-start gap-[10px] overflow-hidden rounded-md bg-ink py-[12px] pl-[16px] pr-[12px] text-text-sm text-cream shadow-3 ${bar} before:bg-lime`,
          title: 'font-medium',
          description: 'font-mono text-text-2xs opacity-80',
          error: 'before:bg-saffron',
          warning: 'before:bg-resin',
          actionButton:
            'ml-auto shrink-0 rounded-sm border border-cream/30 px-[8px] py-[2px] font-mono text-text-2xs text-cream hover:bg-cream/10',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
