// SPIKE (P14) Option B: CopilotKit's BuiltInAgent with one registry-backed tool.
import { BuiltInAgent, defineTool } from '@copilotkit/runtime/v2';
import { z } from 'zod';

import { GOOGLE_PROVIDER_OPTIONS, SPIKE_MODEL, SYSTEM_PROMPT } from './model.js';
import { ME_SUMMARY_DESCRIPTION, meSummary } from './tools.js';

export function createBuiltInAgent(): BuiltInAgent {
  return new BuiltInAgent({
    model: `google/${SPIKE_MODEL}`,
    prompt: SYSTEM_PROMPT,
    tools: [
      defineTool({
        name: 'me_summary',
        description: ME_SUMMARY_DESCRIPTION,
        parameters: z.object({}),
        execute: () => meSummary(),
      }),
    ],
    maxSteps: 3,
    providerOptions: GOOGLE_PROVIDER_OPTIONS,
  });
}
