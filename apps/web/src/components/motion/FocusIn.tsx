// MI-03 Focus-in text (DS §5.3): per word, opacity 0 → 1 and y 12 → 0 with a 40 ms stagger.
// "show": blur 8 px → 0 over 600 ms. "app" (page titles): 240 ms, no blur.
// CSS keyframes (styles/motion.css), so the text animates from the first paint, before hydration.
// Reduced motion → a 120 ms fade. Screen readers get the sentence once.
import { cn } from '@/lib/utils';

import type { CSSProperties, ElementType } from 'react';

export interface FocusInProps {
  text: string;
  variant?: 'show' | 'app';
  as?: ElementType;
  className?: string;
}

export function FocusIn({ text, variant = 'app', as: Tag = 'span', className }: FocusInProps) {
  const words = text.split(/(\s+)/);
  let i = 0;
  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      {words.map((w, k) =>
        /^\s+$/.test(w) || w === '' ? (
          w
        ) : (
          <span
            key={k}
            aria-hidden
            data-variant={variant}
            className={cn('focus-in-word')}
            style={{ '--i': i++ } as CSSProperties}
          >
            {w}
          </span>
        ),
      )}
    </Tag>
  );
}
