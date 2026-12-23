import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Stepper } from './Stepper';

const STEPS = ['Your organisation', 'First site', 'Invite your team', 'Starter catalog'];

describe('Stepper', () => {
  it('marks done, current and future steps', () => {
    render(<Stepper steps={STEPS} current={2} label="Setup progress" />);
    const nav = screen.getByRole('navigation', { name: 'Setup progress' });
    const states = [...nav.querySelectorAll('li[data-state]')].map((li) =>
      li.getAttribute('data-state'),
    );
    expect(states).toEqual(['done', 'done', 'current', 'future']);
    expect(nav.querySelector('[aria-current="step"]')).toHaveTextContent('Invite your team');
  });

  it('shows every step done when current = steps.length', () => {
    render(<Stepper steps={STEPS} current={4} label="Setup progress" />);
    expect(document.querySelectorAll('li[data-state="done"]')).toHaveLength(4);
    expect(document.querySelector('[aria-current]')).toBeNull();
  });
});
