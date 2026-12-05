// SPIKE (P14): model choice. gemini-3.5-flash answered fastest of the free-tier models probed on 5 Dec 2026.
import { env } from '../../config/env.js';

export const SPIKE_MODEL = env.LLM_MODEL ?? 'gemini-3.5-flash';

export const SYSTEM_PROMPT = [
  'You are the HerbProof Copilot (spike). Answer briefly.',
  'Only use tools to learn facts about the user; never invent organisations or roles.',
].join(' ');
