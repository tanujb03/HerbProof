import { describe, expect, it } from 'vitest';

import { cn } from './utils';

describe('cn', () => {
  it('keeps a colour and a Specimen font size side by side', () => {
    expect(cn('bg-fg text-bg-canvas', 'text-text-base')).toBe(
      'bg-fg text-bg-canvas text-text-base',
    );
    expect(cn('text-ink text-text-xs', 'text-text-md')).toBe('text-ink text-text-md');
    expect(cn('text-fg', 'text-fg-muted')).toBe('text-fg-muted');
  });
});
