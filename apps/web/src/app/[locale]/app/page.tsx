// SPIKE (P14) — temporary /app page: proves CopilotKit v2 through the same-origin rewrite.
// Replaced by the real app shell (P5x/P6x). Hard-coded copy is spike-only.
import { CopilotSpike } from './CopilotSpike';

export default function AppSpikePage() {
  return <CopilotSpike />;
}
