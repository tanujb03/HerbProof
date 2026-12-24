import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HudFrame } from './HudFrame';

describe('HudFrame', () => {
  it('draws four corner brackets around the content and a real-text label', () => {
    render(
      <HudFrame label="Upstream ← focus → downstream · depth 3">
        <p>graph</p>
      </HudFrame>,
    );
    expect(screen.getAllByTestId('hud-corner')).toHaveLength(4);
    for (const c of screen.getAllByTestId('hud-corner')) {
      expect(c).toHaveAttribute('aria-hidden');
      expect(c).toHaveClass('size-[16px]', 'border-hud');
    }
    expect(screen.getByText('Upstream ← focus → downstream · depth 3')).toBeVisible();
    expect(screen.getByText('graph')).toBeInTheDocument();
  });
});
