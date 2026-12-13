import { AI_CACHE_PREFIX, storedKeys } from './storage';

export type ChatMessage = { role: 'user' | 'assistant'; content: string; model?: string };
export type Conversation = { id: string; title: string; updatedAt: number; messages: ChatMessage[] };
export type AssistantContext = Record<string, unknown>;

export const NEW_CONVERSATION_TITLE = 'New conversation';
export const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content:
    'Hi there. I’m Daylo, your personal assistant. I can help you make a plan, think through a goal, or find something in your notes. What’s on your mind?',
};
export const OFFLINE_REPLY = 'I’m offline right now. You can still use Daylo to organize your tasks, notes, and goals.';

const MAX_TITLE_LENGTH = 42;
const MAX_CACHED_REPLIES = 50;
const MESSAGES_SENT = 12;
const MESSAGES_IN_CACHE_KEY = 8;

export function createConversation(
  messages: ChatMessage[] = [WELCOME_MESSAGE],
  id = crypto.randomUUID(),
): Conversation {
  return { id, title: NEW_CONVERSATION_TITLE, updatedAt: Date.now(), messages };
}

export function titleFromMessages(messages: ChatMessage[], fallback: string): string {
  return messages.find((message) => message.role === 'user')?.content.slice(0, MAX_TITLE_LENGTH) || fallback;
}

/** 32-bit FNV-1a: a short, stable cache key. Not a security primitive. */
function hash(value: string): string {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
}

type Reply = { content: string; model?: string };

function readCache(key: string): Reply | null {
  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    const { reply, model } = JSON.parse(cached) as { reply: string; model?: string };
    return { content: reply, model };
  } catch {
    return null;
  }
}

function writeCache(key: string, reply: Reply): void {
  try {
    localStorage.setItem(key, JSON.stringify({ reply: reply.content, model: reply.model }));
    const keys = storedKeys(AI_CACHE_PREFIX);
    keys.slice(0, Math.max(0, keys.length - MAX_CACHED_REPLIES)).forEach((stale) => localStorage.removeItem(stale));
  } catch {
    // A full cache is not worth surfacing to the user.
  }
}

/**
 * Sends the conversation to `/api/assistant`. Identical recent exchanges are answered from a
 * small local cache to save free-tier quota. Never throws: failures become a readable reply.
 */
export async function requestAssistantReply(
  messages: ChatMessage[],
  model: string,
  context: AssistantContext,
): Promise<Reply> {
  const recent = messages.slice(-MESSAGES_IN_CACHE_KEY).map(({ role, content }) => ({ role, content }));
  const cacheKey = AI_CACHE_PREFIX + hash(JSON.stringify({ model, context, messages: recent }));

  const cached = readCache(cacheKey);
  if (cached) return cached;

  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: messages.slice(-MESSAGES_SENT), model, context }),
    });
    const data = (await response.json()) as { reply?: string; error?: string; model?: string };
    if (data.reply) {
      const reply = { content: data.reply, model: data.model };
      writeCache(cacheKey, reply);
      return reply;
    }
    return { content: data.error || 'I couldn’t get a response right now.' };
  } catch {
    return { content: OFFLINE_REPLY };
  }
}
