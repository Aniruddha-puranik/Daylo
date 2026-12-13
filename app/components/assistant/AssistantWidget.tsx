'use client';

import { gsap } from 'gsap';
import { BookOpen, MessageCircle, Minimize2, Plus, Send, Target, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type TouchEvent } from 'react';
import { FREE_MODELS, modelLabel } from '@/lib/ai-models';
import { requestAssistantReply, type ChatMessage } from '@/lib/assistant';
import { prefersReducedMotion } from '@/lib/motion';
import { BrandMark } from '../BrandMark';
import { useWorkspace } from '../workspace/WorkspaceProvider';
import { MessageContent } from './MessageContent';
import { useConversations } from './useConversations';

const FOCUSABLE =
  'button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';
const CONTEXT_TASK_LIMIT = 12;
/** A downward swipe that starts near the top of the sheet and travels this far closes it. */
const SWIPE_ZONE_PX = 125;
const SWIPE_DISTANCE_PX = 95;

type AssistantWidgetProps = {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
};

export function AssistantWidget({ open, onOpen, onClose }: AssistantWidgetProps) {
  const { dark, model, setModel, tasks, goals, todayCheckIns, openDialog } = useWorkspace();
  const chats = useConversations();

  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [search, setSearch] = useState('');

  const panelRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const messages = chats.active?.messages ?? [];
  const visibleConversations = chats.conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(search.toLowerCase()),
  );

  /** Animates the panel out, then reports the close. */
  function requestClose() {
    const panel = panelRef.current;
    if (!panel || prefersReducedMotion()) {
      onClose();
      return;
    }
    gsap.to(panel, {
      autoAlpha: 0,
      scale: 0.975,
      y: 14,
      duration: 0.34,
      ease: 'power2.inOut',
      overwrite: 'auto',
      onComplete: onClose,
    });
  }

  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  });

  // Lock page scroll behind the full-screen panel.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  // Focus management: focus the composer on open, trap Tab, close on Escape, restore focus on close.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      requestAnimationFrame(() => launcherRef.current?.focus());
    };
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!open || !scroller) return;
    if (prefersReducedMotion()) scroller.scrollTop = scroller.scrollHeight;
    else gsap.to(scroller, { scrollTop: scroller.scrollHeight, duration: 0.36, ease: 'power2.out', overwrite: 'auto' });
  }, [messages, busy, open, chats.activeId]);

  async function send() {
    const text = draft.trim();
    if (!text || busy || !chats.active) return;

    const conversationId = chats.active.id;
    const thread: ChatMessage[] = [...messages, { role: 'user', content: text }];
    chats.setMessages(conversationId, thread);
    setDraft('');
    setBusy(true);

    const context = {
      tasks: tasks.filter((task) => !task.done).slice(0, CONTEXT_TASK_LIMIT),
      goals,
      habits: todayCheckIns,
    };
    try {
      const reply = await requestAssistantReply(thread, model, context);
      chats.setMessages(conversationId, [...thread, { role: 'assistant', ...reply }]);
    } finally {
      setBusy(false);
    }
  }

  function onComposerKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  function startCreating(kind: 'task' | 'goal') {
    openDialog({ kind });
    requestClose();
  }

  function onSwipeEnd(event: TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    const touch = event.changedTouches[0];
    swipeStart.current = null;
    if (!start || !touch) return;

    const deltaY = touch.clientY - start.y;
    const deltaX = touch.clientX - start.x;
    if (start.y < SWIPE_ZONE_PX && deltaY > SWIPE_DISTANCE_PX && Math.abs(deltaY) > Math.abs(deltaX) * 1.25) {
      requestClose();
    }
  }

  if (!open) {
    return (
      // Distinct keys so React never reuses the animated panel node (and its inline GSAP styles) for the launcher.
      <div key="launcher" className="assistant-widget">
        <button
          ref={launcherRef}
          type="button"
          className="assistant-launch"
          aria-label="Open Daylo assistant"
          onClick={onOpen}
        >
          <MessageCircle size={21} />
          <span>Ask Daylo</span>
        </button>
      </div>
    );
  }

  return (
    <div key="panel" ref={panelRef} className="assistant-widget open">
      <section
        className={`assistant-fullscreen ${historyOpen ? 'history-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Daylo AI assistant"
        tabIndex={-1}
      >
        <header
          className="assistant-modal-head"
          onTouchStart={(event) => {
            const touch = event.touches[0];
            swipeStart.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchEnd={onSwipeEnd}
        >
          <div className="assistant-identity">
            <BrandMark onDark={dark} size="sm" />
            <div>
              <strong>Daylo assistant</strong>
              <span>Planning, ideas, and everyday questions</span>
            </div>
          </div>
          <div className="assistant-modal-actions">
            <button
              type="button"
              className="iconbtn mobile-history-toggle"
              aria-label="Show conversations"
              aria-expanded={historyOpen}
              onClick={() => setHistoryOpen((value) => !value)}
            >
              <BookOpen size={17} />
            </button>
            <button
              type="button"
              className="button outline small"
              onClick={() => {
                chats.startNew();
                setDraft('');
                setHistoryOpen(false);
              }}
            >
              <Plus size={14} /> New chat
            </button>
            <button
              type="button"
              className="iconbtn"
              aria-label="Minimize assistant"
              title="Minimize"
              onClick={requestClose}
            >
              <Minimize2 size={17} />
            </button>
            <button type="button" className="iconbtn" aria-label="Close assistant" title="Close" onClick={requestClose}>
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="assistant-workarea">
          {historyOpen && (
            <button
              type="button"
              className="history-backdrop"
              aria-label="Close conversations"
              onClick={() => setHistoryOpen(false)}
            />
          )}

          <aside className="history">
            <div className="history-title">Your conversations</div>
            <input
              className="search history-search"
              type="search"
              aria-label="Search conversations"
              placeholder="Search chats"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="history-list">
              {visibleConversations.map((conversation) => {
                const selected = conversation.id === chats.activeId;
                return (
                  <div className={`history-row ${selected ? 'selected' : ''}`} key={conversation.id}>
                    <button
                      type="button"
                      aria-current={selected ? 'page' : undefined}
                      onClick={() => {
                        chats.select(conversation.id);
                        setHistoryOpen(false);
                      }}
                    >
                      {conversation.title}
                    </button>
                    <button
                      type="button"
                      className="iconbtn"
                      aria-label={`Delete chat ${conversation.title}`}
                      onClick={() => chats.remove(conversation.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
              {!visibleConversations.length && <div className="history-empty">No matching conversations.</div>}
            </div>
            <div className="history-foot">Saved on this device</div>
          </aside>

          <section className="assistant-chat">
            <div className="chat-modelbar">
              <span className="chat-model-status">
                <span className="online-dot" aria-hidden="true" />
                Free models · automatic fallback
              </span>
              <label className="model-picker">
                <span>Model</span>
                <select
                  aria-label="Free model"
                  className="field"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                >
                  {FREE_MODELS.map(({ id, label }) => (
                    <option value={id} key={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="chat-scroll" data-lenis-prevent ref={scrollRef} aria-live="polite">
              <div className="chat-thread">
                {messages.map((message, index) => (
                  <div
                    key={`${chats.activeId}-${index}`}
                    className={`bubble ${message.role === 'user' ? 'user' : 'ai'}`}
                  >
                    <MessageContent content={message.content} />
                    {message.model && <small className="response-model">Reply from {modelLabel(message.model)}</small>}
                  </div>
                ))}
                {busy && (
                  <div className="bubble ai typing">
                    <span /> <span /> <span /> <b>Thinking…</b>
                  </div>
                )}
              </div>
            </div>

            {messages.length === 1 && (
              <div className="assistant-quick-actions">
                <span>Try asking Daylo</span>
                <button type="button" className="button outline small" onClick={() => startCreating('task')}>
                  <Plus size={13} /> Add a task
                </button>
                <button type="button" className="button outline small" onClick={() => startCreating('goal')}>
                  <Target size={13} /> Create a goal
                </button>
              </div>
            )}

            <form
              className="chatbox full-chatbox"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <div className="compose">
                <textarea
                  ref={inputRef}
                  aria-label="Message Daylo"
                  placeholder="Ask Daylo anything…"
                  value={draft}
                  rows={2}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onComposerKeyDown}
                />
                <button
                  type="submit"
                  className="button send-button"
                  aria-label="Send message"
                  disabled={busy || !draft.trim()}
                >
                  <Send size={16} />
                </button>
              </div>
              <div className="chat-disclaimer">
                AI can make mistakes. Selected task and goal context may be sent to OpenRouter.
              </div>
            </form>
          </section>
        </div>
      </section>
    </div>
  );
}
