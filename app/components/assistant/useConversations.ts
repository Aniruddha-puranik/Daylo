import { useEffect } from 'react';
import {
  NEW_CONVERSATION_TITLE,
  createConversation,
  titleFromMessages,
  type ChatMessage,
  type Conversation,
} from '@/lib/assistant';
import { STORAGE_KEYS, usePersistentState } from '@/lib/storage';

const WELCOME_ID = 'welcome';
const INITIAL_CONVERSATIONS = [createConversation(undefined, WELCOME_ID)];

/** Saved assistant conversations plus the active one. */
export function useConversations() {
  const [conversations, setConversations] = usePersistentState<Conversation[]>(
    STORAGE_KEYS.conversations,
    INITIAL_CONVERSATIONS,
  );
  const [activeId, setActiveId] = usePersistentState<string>(STORAGE_KEYS.activeConversation, WELCOME_ID);

  // One-time migration from the single-thread format (`daylo_chat`) used by earlier versions.
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.conversations)) return;
      const legacy: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.legacyConversation) ?? 'null');
      if (!Array.isArray(legacy) || !legacy.length) return;

      const messages = legacy as ChatMessage[];
      const migrated = { ...createConversation(messages), title: titleFromMessages(messages, 'Previous conversation') };
      setConversations([migrated]);
      setActiveId(migrated.id);
    } catch {
      // Corrupt legacy data: start fresh.
    }
  }, [setConversations, setActiveId]);

  // Earlier versions could save several empty threads; keep only the first untouched one.
  useEffect(() => {
    const isEmpty = (conversation: Conversation) => !conversation.messages.some((m) => m.role === 'user');
    if (conversations.filter(isEmpty).length < 2) return;
    const keepId = conversations.find(isEmpty)?.id;
    setConversations((current) =>
      current.filter((conversation) => !isEmpty(conversation) || conversation.id === keepId),
    );
  }, [conversations, setConversations]);

  const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0];

  function setMessages(conversationId: string, messages: ChatMessage[]) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages,
              updatedAt: Date.now(),
              title:
                conversation.title === NEW_CONVERSATION_TITLE
                  ? titleFromMessages(messages, conversation.title)
                  : conversation.title,
            }
          : conversation,
      ),
    );
  }

  /** Opens a fresh conversation, reusing an untouched one instead of piling up empty threads. */
  function startNew() {
    const untouched = conversations.find((conversation) => !conversation.messages.some((m) => m.role === 'user'));
    if (untouched) {
      setActiveId(untouched.id);
      return;
    }
    const conversation = createConversation();
    setConversations((current) => [conversation, ...current]);
    setActiveId(conversation.id);
  }

  function remove(id: string) {
    const remaining = conversations.filter((conversation) => conversation.id !== id);
    if (!remaining.length) {
      const fresh = createConversation();
      setConversations([fresh]);
      setActiveId(fresh.id);
      return;
    }
    setConversations(remaining);
    if (activeId === id) setActiveId(remaining[0].id);
  }

  return {
    conversations,
    active,
    activeId: active?.id ?? activeId,
    select: setActiveId,
    setMessages,
    startNew,
    remove,
  };
}
