import type { ReactNode } from 'react';

const INLINE_TOKEN = /(\*\*.+?\*\*|\*.+?\*|`.+?`)/g;
const LIST_ITEM = /^(?:[-*]|\d+\.)\s+(.*)$/;

/** Renders **bold**, *italic*, and `code` spans. Text is never injected as HTML. */
function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_TOKEN).map((part, index) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**'))
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`'))
      return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

/** A deliberately small Markdown subset for assistant replies: paragraphs, lists, quotes, inline emphasis. */
export function MessageContent({ content }: { content: string }) {
  return (
    <div className="message-content">
      {content.split('\n').map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div className="message-line message-break" key={index} aria-hidden="true" />;

        if (trimmed.startsWith('>')) {
          return (
            <blockquote className="message-quote" key={index}>
              {renderInline(trimmed.replace(/^>\s?/, ''))}
            </blockquote>
          );
        }

        const listItem = trimmed.match(LIST_ITEM);
        return (
          <div className={`message-line${listItem ? ' message-list-item' : ''}`} key={index}>
            {renderInline(listItem ? listItem[1] : line)}
          </div>
        );
      })}
    </div>
  );
}
