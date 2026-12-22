// MI-18 (DS §5.3): every /app navigation remounts this template, so the incoming page fades in.
// The sidebar and top bar live in the layout (AppShell) and never animate.
import { RouteTransition } from '@/components/motion/RouteTransition';

import type { ReactNode } from 'react';

export default function AppTemplate({ children }: { children: ReactNode }) {
  return <RouteTransition>{children}</RouteTransition>;
}
