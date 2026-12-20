// SPIKE (P14), dev only now: proves CopilotKit v2 through the same-origin rewrite. The real Copilot
// arrives in P77; /app is the shell since P55. Hard-coded copy is spike-only.
import { notFound } from 'next/navigation';

import { CopilotSpike } from './CopilotSpike';

export default function CopilotSpikePage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <CopilotSpike />;
}
