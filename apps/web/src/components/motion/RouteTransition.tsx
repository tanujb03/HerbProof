// MI-18 Route transition (app) (DS §5.3), used by app/[locale]/app/template.tsx: the incoming main
// content fades in (120 ms, CSS so it runs before hydration). The page header scrambles its kicker
// (MI-01) and focuses its title in (MI-03, app variant); sections use FadeUp (8 px, 30 ms stagger).
// The sidebar and top bar live in the layout and never animate. Reduced motion → the 120 ms fade.
// The App Router unmounts the old page at once, so there is no outgoing fade (logged in progress.md).
import type { ReactNode } from 'react';

export function RouteTransition({ children }: { children: ReactNode }) {
  return <div className="route-enter">{children}</div>;
}
