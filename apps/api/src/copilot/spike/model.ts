// SPIKE (P14) → real config in P74: the one place that chooses the model and how it thinks.
import { env } from '../../config/env.js';

/** gemini-3.5-flash-lite: the free-tier model on the owner's AI Studio project (RPD 500; ADR-0006). */
export const SPIKE_MODEL = env.LLM_MODEL;

/**
 * Gemini 3 thinking level. Never "minimal": Google warns it can end multi-step tool use early,
 * and the Copilot's plans are multi-step. "low" keeps latency down while tool chains complete.
 */
export type ThinkingLevel = 'low' | 'medium' | 'high';
export const THINKING_LEVEL: ThinkingLevel = 'low';

/** AI SDK form (CopilotKit BuiltInAgent → @ai-sdk/google). */
export const GOOGLE_PROVIDER_OPTIONS = {
  google: { thinkingConfig: { thinkingLevel: THINKING_LEVEL } },
};

/** LangChain form (@langchain/google-genai uses upper-case levels). */
export const LANGCHAIN_THINKING_CONFIG = {
  thinkingLevel: THINKING_LEVEL.toUpperCase() as 'LOW' | 'MEDIUM' | 'HIGH',
};

export const SYSTEM_PROMPT = [
  'You are the HerbProof Copilot (spike). Answer briefly.',
  'Only use tools to learn facts about the user; never invent organisations or roles.',
].join(' ');
