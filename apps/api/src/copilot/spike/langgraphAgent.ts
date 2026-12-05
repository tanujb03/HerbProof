// SPIKE (P14) Option A: a 3-node LangGraph JS StateGraph (reason → execute → report) with one
// interrupt(), Postgres checkpoints in schema `langgraph`, exposed to CopilotKit as an AG-UI agent.
import { AbstractAgent, EventType, type BaseEvent, type RunAgentInput } from '@ag-ui/client';
import { HumanMessage, ToolMessage } from '@langchain/core/messages';
import { tool } from '@langchain/core/tools';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import {
  Command,
  END,
  interrupt,
  MessagesAnnotation,
  START,
  StateGraph,
} from '@langchain/langgraph';
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres';
import { Observable } from 'rxjs';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import { env } from '../../config/env.js';

import { LANGCHAIN_THINKING_CONFIG, SPIKE_MODEL, SYSTEM_PROMPT } from './model.js';
import { ME_SUMMARY_DESCRIPTION, meSummary } from './tools.js';

import type { AIMessage, BaseMessage } from '@langchain/core/messages';

const meSummaryTool = tool(() => meSummary(), {
  name: 'me_summary',
  description: ME_SUMMARY_DESCRIPTION,
  schema: z.object({}),
});

function model() {
  return new ChatGoogleGenerativeAI({
    model: SPIKE_MODEL,
    apiKey: env.GOOGLE_API_KEY,
    temperature: 0,
    thinkingConfig: LANGCHAIN_THINKING_CONFIG,
  });
}

let compiled: Promise<ReturnType<typeof build>> | null = null;

function build(checkpointer: PostgresSaver) {
  const graph = new StateGraph(MessagesAnnotation)
    // reason: the LLM picks a tool (or answers directly).
    .addNode('reason', async (state) => {
      const reply = await model()
        .bindTools([meSummaryTool])
        .invoke([new HumanMessage({ content: SYSTEM_PROMPT }), ...state.messages]);
      return { messages: [reply] };
    })
    // execute: pause for a human decision (the shape a WRITE confirm will take), then run the tool.
    .addNode('execute', async (state) => {
      const last = state.messages.at(-1) as AIMessage;
      const call = last.tool_calls?.[0];
      if (!call?.id) return {};
      const decision = interrupt<{ kind: string; tool: string }, { approved?: boolean }>({
        kind: 'confirm',
        tool: call.name,
      });
      const content = decision.approved
        ? JSON.stringify(await meSummary())
        : JSON.stringify({ skipped: 'The user declined.' });
      return { messages: [new ToolMessage({ tool_call_id: call.id, content })] };
    })
    // report: a plain answer from the tool result, streamed to the client.
    .addNode('report', async (state) => {
      const reply = await model().invoke([
        new HumanMessage({ content: SYSTEM_PROMPT }),
        ...state.messages,
      ]);
      return { messages: [reply] };
    })
    .addEdge(START, 'reason')
    .addConditionalEdges('reason', (s) =>
      (s.messages.at(-1) as AIMessage).tool_calls?.length ? 'execute' : END,
    )
    .addEdge('execute', 'report')
    .addEdge('report', END);
  return graph.compile({ checkpointer });
}

async function getGraph() {
  compiled ??= (async () => {
    const saver = PostgresSaver.fromConnString(env.DATABASE_URL, { schema: 'langgraph' });
    await saver.setup();
    return build(saver);
  })();
  return compiled;
}

function textOf(message: BaseMessage): string {
  const c = message.content;
  if (typeof c === 'string') return c;
  return c
    .map((part) => ('text' in part && typeof part.text === 'string' ? part.text : ''))
    .join('');
}

export class LangGraphSpikeAgent extends AbstractAgent {
  constructor() {
    super({ agentId: 'langgraph', description: 'Option A spike: LangGraph JS with interrupt()' });
  }

  override clone(): LangGraphSpikeAgent {
    const copy = new LangGraphSpikeAgent();
    copy.threadId = this.threadId;
    copy.messages = [...this.messages];
    return copy;
  }

  run(input: RunAgentInput): Observable<BaseEvent> {
    return new Observable<BaseEvent>((sub) => {
      const emit = (e: BaseEvent) => {
        sub.next(e);
      };
      void (async () => {
        try {
          emit({
            type: EventType.RUN_STARTED,
            threadId: input.threadId,
            runId: input.runId,
          });
          const graph = await getGraph();
          const config = {
            configurable: { thread_id: input.threadId },
            streamMode: 'messages' as const,
          };

          // Resume a paused run, or start from the latest user message (earlier ones are checkpointed).
          const resume = input.resume?.[0];
          const lastUser = [...input.messages].reverse().find((m) => m.role === 'user');
          const graphInput = resume
            ? (new Command({
                resume:
                  resume.status === 'resolved' ? (resume.payload as unknown) : { approved: false },
              }) as never)
            : {
                messages: [
                  new HumanMessage({
                    content: typeof lastUser?.content === 'string' ? lastUser.content : '',
                  }),
                ],
              };

          // Stream report/reason tokens as AG-UI text events.
          let messageId: string | null = null;
          for await (const [chunk, meta] of await graph.stream(graphInput, config)) {
            const node = (meta as { langgraph_node?: string }).langgraph_node;
            const text = textOf(chunk);
            if (!text || (node !== 'report' && node !== 'reason')) continue;
            if (!messageId) {
              messageId = uuidv7();
              emit({
                type: EventType.TEXT_MESSAGE_START,
                messageId,
                role: 'assistant',
              });
            }
            emit({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: text });
          }
          if (messageId) emit({ type: EventType.TEXT_MESSAGE_END, messageId });

          // Paused at interrupt()? Finish with the standard AG-UI interrupt outcome.
          const snapshot = await graph.getState({ configurable: { thread_id: input.threadId } });
          const pending = snapshot.tasks.flatMap((t) => t.interrupts);
          emit({
            type: EventType.RUN_FINISHED,
            threadId: input.threadId,
            runId: input.runId,
            ...(pending.length > 0 && {
              outcome: {
                type: 'interrupt',
                interrupts: pending.map((p) => ({
                  id: p.id ?? uuidv7(),
                  reason: 'confirm',
                  message: 'Allow the Copilot to read your profile?',
                  responseSchema: { type: 'object', properties: { approved: { type: 'boolean' } } },
                  metadata: { value: p.value as unknown },
                })),
              },
            }),
          });
          sub.complete();
        } catch (err) {
          emit({
            type: EventType.RUN_ERROR,
            message: err instanceof Error ? err.message : String(err),
          });
          sub.complete();
        }
      })();
    });
  }
}
