import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FormField } from '@/components/domain/FormField';
import { Input } from '@/components/ui/input';
import { authErrorKey } from '@/lib/auth/client';
import { renderIntl } from '@/test/intl';

import { AuthSubmit, FormBanner, PasswordInput, PasswordMeter, useBannerFocus } from './AuthParts';

afterEach(() => {
  vi.useRealTimers();
});

describe('PasswordMeter', () => {
  it('fills segments by the shared score rule', () => {
    const { rerender } = renderIntl(<PasswordMeter password="" />);
    const meter = screen.getByRole('meter', { name: 'Password strength' });
    expect(meter).toHaveAttribute('aria-valuenow', '0');
    rerender(<PasswordMeter password="abcdefgh12!!" />);
    expect(meter).toHaveAttribute('aria-valuenow', '4');
    expect(meter).toHaveAttribute('aria-valuetext', 'Strong');
    expect(meter.querySelectorAll('[data-on]')).toHaveLength(4);
    expect(screen.getByText('12+ characters. Mix letters, numbers, symbols.')).toBeInTheDocument();
  });
});

describe('PasswordInput', () => {
  it('toggles visibility', async () => {
    renderIntl(<PasswordInput aria-label="pw" />);
    const input = screen.getByLabelText('pw');
    expect(input).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

function BannerHost({ msg }: { msg: string | null }) {
  const ref = useBannerFocus(msg);
  return msg ? <FormBanner ref={ref}>{msg}</FormBanner> : null;
}

describe('FormBanner', () => {
  it('takes focus when a message appears', () => {
    const { rerender } = renderIntl(<BannerHost msg={null} />);
    rerender(<BannerHost msg="Email or password is incorrect." />);
    expect(screen.getByRole('alert')).toHaveFocus();
  });
});

describe('AuthSubmit', () => {
  it('shows the waking helper after 4 s of pending, and a fixed-width loader', () => {
    vi.useFakeTimers();
    const { rerender } = renderIntl(<AuthSubmit pending={false}>Sign in</AuthSubmit>);
    rerender(<AuthSubmit pending>Sign in</AuthSubmit>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/Waking the server/)).toBeNull();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Waking the server… (free tier, up to a minute)')).toBeInTheDocument();
    rerender(<AuthSubmit pending={false}>Sign in</AuthSubmit>);
    expect(screen.queryByText(/Waking the server/)).toBeNull();
  });
});

describe('FormField', () => {
  it('links the error to the control and marks it invalid', () => {
    renderIntl(
      <FormField label="Email" error="Enter a valid email address.">
        {(a11y) => <Input {...a11y} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid email address.');
  });
});

describe('authErrorKey', () => {
  it('maps statuses and codes to copy keys', () => {
    expect(authErrorKey({ status: 401 }, 'login')).toBe('wrongCredentials');
    expect(authErrorKey({ status: 429 }, 'login')).toBe('rateLimited');
    expect(authErrorKey({ status: 502 })).toBe('unreachable');
    expect(authErrorKey({ status: 422, code: 'USER_ALREADY_EXISTS' }, 'signup')).toBe('exists');
    expect(authErrorKey({ status: 400 })).toBe('generic');
  });
});
