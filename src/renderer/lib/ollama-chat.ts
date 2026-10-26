import { AIMessage, HumanMessage, SystemMessage, ToolMessage, type BaseMessage } from '@langchain/core/messages';
import {
  StateGraph,
  MessagesAnnotation,
  START,
  END,
  MemorySaver,
  GraphRecursionError,
  type LangGraphRunnableConfig,
} from '@langchain/langgraph';
import { ToolNode, toolsCondition } from '@langchain/langgraph/prebuilt';
import { notesTools } from '../tools/notes-tool';
import { screenshotTool } from '../tools/screenshot';
import { remindersTools } from '../tools/reminders';
import { loadAgentTools } from '../tools/agent-tools';
import { pikoPersona } from '../components/pikobot/persona';
import { createChatModel, type ModelChoice } from './chat-models';

const MAX_TOOL_STEPS = 30;
const FINISHING_TOOLS = new Set([
  'open',
  'close_window',
  'file_ops',
  'chrome_open',
  'take_screenshot',
  'create_note',
  'add_to_note',
  'edit_note',
  'delete_note',
  'create_reminder',
  'cancel_reminder',
]);

const MORE_TO_DO = /\b(and|then|after|send|message|reply|type|write|search|click|upload|attach|post|fill|play)\b/i;
const TOO_MANY_STEPS_REPLY = `I stopped after ${MAX_TOOL_STEPS} steps without finishing. Try splitting the task into smaller parts.`;

const checkpointer = new MemorySaver();

type ContentPart = { type: string; text?: string; image_url?: { url: string } };

const isPictureResult = (message: BaseMessage) => message.type === 'tool' && Array.isArray(message.content);

/**
 * Prepares the history for the model. see_screen results hold a picture, but most models only accept
 * pictures in user messages. So each tool result keeps just its text, and the newest picture is sent
 * as a user message right after that group of tool results. Older pictures are dropped to save tokens.
 */
function withScreenshots(messages: BaseMessage[]) {
  const newestPicture = messages.findLastIndex(isPictureResult);
  const result: BaseMessage[] = [];
  let pending: HumanMessage | null = null;

  messages.forEach((message, index) => {
    // Tool results must stay right after the AI message that asked for them, so the picture
    // waits until the next message that isn't a tool result.
    if (pending && message.type !== 'tool') {
      result.push(pending);
      pending = null;
    }

    if (!isPictureResult(message)) {
      result.push(message);
      return;
    }

    const parts = message.content as ContentPart[];
    const text = parts.find((part) => part.type === 'text')?.text ?? '';
    result.push(new ToolMessage({ content: text, tool_call_id: (message as ToolMessage).tool_call_id }));

    const image = parts.find((part) => part.type === 'image_url')?.image_url?.url;
    if (index === newestPicture && image) {
      pending = new HumanMessage({
        content: [
          { type: 'text', text: 'The screen:' },
          { type: 'image_url', image_url: { url: image } },
        ],
      });
    }
  });

  if (pending) result.push(pending);
  return result;
}

/** The tool results from the last step (everything after the last message that isn't a tool result). */
function lastToolResults(messages: BaseMessage[]) {
  const start = messages.findLastIndex((message) => message.type !== 'tool') + 1;
  return messages.slice(start) as ToolMessage[];
}

/** A tool result without the extra words LangChain adds to errors. */
const resultText = (message: ToolMessage) => String(message.content).replace(/^Error: |\n Please fix your mistakes\.$/g, '');

/**
 * Decides what happens after the tools run:
 * - 'stuck': the same tool failed with the same error twice in this task, so stop instead of looping.
 * - 'done': every tool finished something the user asked for (like opening a file), and the user's
 *   message doesn't ask for more ("open it and then..."). Piko replies with the tool's result,
 *   which saves a slow extra model call.
 * - 'llm': otherwise, the model looks at the results and decides the next step.
 */
function afterTools(state: typeof MessagesAnnotation.State, config: LangGraphRunnableConfig) {
  const taskStart = state.messages.findLastIndex((message) => message.type === 'human');
  const task = state.messages.slice(taskStart);

  const failures = task.filter((message) => message.type === 'tool' && (message as ToolMessage).status === 'error');
  const failureKeys = failures.map((message) => `${message.name}: ${message.content}`);
  const repeatedFailure = new Set(failureKeys).size < failureKeys.length;
  if (repeatedFailure) return 'stuck';

  const results = lastToolResults(state.messages);
  const finished = results.every((message) => message.status !== 'error' && FINISHING_TOOLS.has(message.name ?? ''));
  const userWantsMore = MORE_TO_DO.test(config.configurable?.userMessage ?? '');
  if (finished && !userWantsMore) return 'done';

  return 'llm';
}

async function buildGraph() {
  const tools = [...notesTools, ...remindersTools, screenshotTool, ...(await loadAgentTools())];

  async function chatModel(state: typeof MessagesAnnotation.State, config: LangGraphRunnableConfig) {
    const model = (await createChatModel(config.configurable?.choice)).bindTools(tools);
    const persona = pikoPersona(await window.piko.system.getInfo());
    const startedAt = Date.now();
    const response = await model.invoke([new SystemMessage(persona), ...withScreenshots(state.messages)]);
    console.log(`Chat: ${config.configurable?.choice?.model} answered in ${Date.now() - startedAt} ms`);
    return { messages: [response] };
  }

  return new StateGraph(MessagesAnnotation)
    .addNode('llm', chatModel)
    .addNode('tools', new ToolNode(tools))
    .addNode('done', (state) => ({ messages: [new AIMessage(lastToolResults(state.messages).map(resultText).join(' '))] }))
    .addNode('stuck', (state) => {
      const failed = lastToolResults(state.messages).find((message) => message.status === 'error');
      return { messages: [new AIMessage(`I got stuck: ${failed ? resultText(failed) : 'the same step kept failing'}`)] };
    })
    .addEdge(START, 'llm')
    .addConditionalEdges('llm', toolsCondition)
    .addConditionalEdges('tools', afterTools, ['llm', 'done', 'stuck'])
    .addEdge('done', END)
    .addEdge('stuck', END)
    .compile({ checkpointer });
}

let graph: ReturnType<typeof buildGraph> | null = null;

let threadId = crypto.randomUUID();

export interface ChatEvents {
  onText: (text: string) => void;
  onToolsStart?: (toolNames: string[]) => void;
  onToolsDone?: () => void;
}

export async function chatWithPiko(message: string, events: ChatEvents, choice?: ModelChoice) {
  const { activeModel, provider } = await window.piko.settings.get();
  choice ??= activeModel ? { provider, model: activeModel } : undefined;
  if (!choice) throw new Error('No model is set up yet - finish setup first.');

  let reply = '';
  try {
    graph ??= buildGraph();
    const stream = await (await graph).stream(
      { messages: [new HumanMessage(message)] },
      {
        configurable: { thread_id: threadId, choice, userMessage: message },
        streamMode: ['messages', 'updates'],
        recursionLimit: MAX_TOOL_STEPS * 2 + 1,
      }
    );

    for await (const [mode, data] of stream) {
      if (mode === 'messages') {
        const [chunk, metadata] = data;
        if (metadata.langgraph_node !== 'llm' || typeof chunk.content !== 'string' || !chunk.content) continue;

        reply += chunk.content;
        events.onText(chunk.content);
      }

      if (mode === 'updates') {
        const toolCalls = data.llm?.messages.at(-1)?.tool_calls ?? [];
        if (toolCalls.length) events.onToolsStart?.(toolCalls.map((call) => call.name));
        if (data.tools) events.onToolsDone?.();
        const ending = data.done ?? data.stuck;
        if (ending) {
          const text = String(ending.messages[0].content);
          reply += text;
          events.onText(text);
        }
      }
    }

    return reply;
  } catch (error) {
    threadId = crypto.randomUUID();
    if (!(error instanceof GraphRecursionError)) throw error;

    events.onText(TOO_MANY_STEPS_REPLY);
    return reply + TOO_MANY_STEPS_REPLY;
  }
}
