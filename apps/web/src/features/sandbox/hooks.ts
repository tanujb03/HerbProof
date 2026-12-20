'use client';

// Sandbox (SDD §14): reset refreshes everything; story progress has its own query.
import { useApiQuery, useCommand, type Invalidation } from '@/lib/api/hooks';

import type { CommandName, Queries } from '@/lib/api/registry';

export const sandboxInvalidations = {
  'sandbox.reset': '*',
  'sandbox.storyCheckpoint': ['sandbox.storyProgress'],
  'sandbox.storyAdvance': ['sandbox.storyProgress'],
} as const satisfies Partial<Record<CommandName, Invalidation>>;

export const useStoryProgress = (input: Queries['sandbox.storyProgress']['input']) =>
  useApiQuery('sandbox.storyProgress', input);
export const useSandboxCommand = <N extends keyof typeof sandboxInvalidations>(name: N) =>
  useCommand(name, sandboxInvalidations[name]);
