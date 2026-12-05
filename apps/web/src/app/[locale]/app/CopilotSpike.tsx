'use client';

// SPIKE (P14): bare sign-in + CopilotSidebar. Not product UI.
import { CopilotKit, CopilotSidebar } from '@copilotkit/react-core/v2';
import '@copilotkit/react-core/v2/styles.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

interface SessionInfo {
  user?: { name: string; email: string };
}

type FormSubmit = { preventDefault(): void; currentTarget: HTMLFormElement };

function field(f: FormData, name: string): string {
  const v = f.get(name);
  return typeof v === 'string' ? v : '';
}

async function post(path: string, body: unknown): Promise<Response> {
  return fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function CopilotSpike() {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const { data: session } = useQuery({
    queryKey: ['spike', 'session'],
    queryFn: async (): Promise<SessionInfo | null> => {
      const res = await fetch('/api/auth/get-session');
      return res.ok ? ((await res.json()) as SessionInfo | null) : null;
    },
  });

  async function submit(e: FormSubmit, mode: 'sign-up' | 'sign-in') {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = field(f, 'email');
    const password = field(f, 'password');
    const res =
      mode === 'sign-up'
        ? await post('/api/auth/sign-up/email', {
            name: field(f, 'name') || 'Spike User',
            email,
            password,
          })
        : await post('/api/auth/sign-in/email', { email, password });
    setError(res.ok ? '' : `${mode} failed (${String(res.status)})`);
    await queryClient.invalidateQueries({ queryKey: ['spike', 'session'] });
  }

  if (!session?.user) {
    return (
      <main data-testid="spike-auth">
        <h1>Copilot spike — sign in</h1>
        <form onSubmit={(e) => void submit(e, 'sign-up')}>
          <input name="name" placeholder="Name" />
          <input name="email" type="email" placeholder="Email" required />
          <input
            name="password"
            type="password"
            placeholder="Password (12+)"
            required
            minLength={12}
          />
          <button type="submit">Sign up</button>
        </form>
        <form onSubmit={(e) => void submit(e, 'sign-in')}>
          <input name="email" type="email" placeholder="Email" required />
          <input name="password" type="password" placeholder="Password" required />
          <button type="submit">Sign in</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </main>
    );
  }

  return (
    <CopilotKit runtimeUrl="/api/copilotkit" agentId="default">
      <main data-testid="spike-app">
        <h1>Copilot spike</h1>
        <p>Signed in as {session.user.email}. Ask: “Which organisations am I in?”</p>
      </main>
      <CopilotSidebar defaultOpen />
    </CopilotKit>
  );
}
