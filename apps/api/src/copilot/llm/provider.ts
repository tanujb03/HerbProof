// The Copilot's model (SDD §15.10, P74). One interface, so the graph runs the same against Gemini
// and against scripted fakes in tests (no live calls in the test suite).
// - Primary: LangChain Google GenAI, `LLM_MODEL` (default gemini-3.5-flash-lite: the only free-tier
//   model on the project, ADR-0006), temperature 0.2, thinking level low, 30 s timeout.
// - Fallback (`LLM_FALLBACK`): ADR-0006 chose no second provider (none is free without a card), so
//   the fallback is a stub that answers E_COPILOT_QUOTA: "the Copilot is resting".
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

import { env } from '../../config/env.js';
import { AppError } from '../../core/errors/AppError.js';

import type { CopilotTool, JsonSchema } from '../tools/fromRegistry.js';
import type { AIMessage, BaseMessage } from '@langchain/core/messages';

export const LLM_TIMEOUT_MS = 30_000;
/** Gemini 3 thinking level. Never "minimal": it can end multi-step tool use early (ADR-0006). */
const THINKING = { thinkingLevel: 'LOW' as const };

export interface ChatModel {
  /** One model call. `tools` empty = answer in text only. */
  invoke(
    messages: BaseMessage[],
    tools: readonly CopilotTool[],
    signal?: AbortSignal,
  ): Promise<AIMessage>;
}

function declaration(t: CopilotTool): {
  name: string;
  description: string;
  parameters?: JsonSchema;
} {
  const empty =
    t.parameters.type === 'object' && Object.keys(t.parameters.properties ?? {}).length === 0;
  return {
    name: t.name,
    description: t.description,
    ...(empty ? {} : { parameters: t.parameters }),
  };
}

export class GeminiModel implements ChatModel {
  private readonly llm = new ChatGoogleGenerativeAI({
    model: env.LLM_MODEL,
    apiKey: env.GOOGLE_API_KEY,
    temperature: 0.2,
    maxRetries: 1,
    thinkingConfig: THINKING,
  });

  async invoke(messages: BaseMessage[], tools: readonly CopilotTool[], signal?: AbortSignal) {
    const timeout = AbortSignal.timeout(LLM_TIMEOUT_MS);
    const runnable =
      tools.length > 0
        ? this.llm.bindTools([{ functionDeclarations: tools.map(declaration) }] as never)
        : this.llm;
    try {
      return await runnable.invoke(messages, {
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (err) {
      // Provider quota / overload → the same honest "resting" answer as our own cap.
      const status = (err as { status?: number }).status;
      if (status === 429 || status === 503) throw new AppError('E_COPILOT_QUOTA', { cause: err });
      throw err;
    }
  }
}

/** The configured fallback: none is free without a card (ADR-0006), so it always rests. */
export class RestingModel implements ChatModel {
  invoke(): Promise<AIMessage> {
    return Promise.reject(
      new AppError('E_COPILOT_QUOTA', { message: 'The Copilot is resting for today.' }),
    );
  }
}

/** Primary, then the fallback when the primary is over quota. */
export class ChainModel implements ChatModel {
  constructor(private readonly chain: ChatModel[]) {}
  async invoke(messages: BaseMessage[], tools: readonly CopilotTool[], signal?: AbortSignal) {
    let last: unknown;
    for (const m of this.chain) {
      try {
        return await m.invoke(messages, tools, signal);
      } catch (err) {
        last = err;
        if (!(err instanceof AppError && err.code === 'E_COPILOT_QUOTA')) throw err;
      }
    }
    throw last;
  }
}

let model: ChatModel | null = null;
/** The production model chain; tests pass their own ChatModel to the graph instead. */
export function defaultModel(): ChatModel {
  if (!env.GOOGLE_API_KEY) return new RestingModel();
  model ??= new ChainModel([new GeminiModel(), new RestingModel()]);
  return model;
}
