'use client';

import { Pin, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { deleteNote, filterNotes } from '@/lib/productivity';
import { EmptyState } from '../../ui/EmptyState';
import { PageHeader } from '../../ui/PageHeader';
import { useWorkspace } from '../WorkspaceProvider';

export function NotesView() {
  const { notes, setNotes, openDialog } = useWorkspace();
  const [query, setQuery] = useState('');
  const visible = filterNotes(notes, query);
  const createNote = () => openDialog({ kind: 'note' });

  return (
    <>
      <PageHeader
        title="Notes"
        subtitle="A place for thoughts, plans, and little reminders."
        actions={
          <div className="toolbar">
            <input
              className="search"
              type="search"
              aria-label="Find a note"
              placeholder="Find a note..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="button" className="button" onClick={createNote}>
              <Plus size={14} /> New note
            </button>
          </div>
        }
      />

      <div className="notesgrid grid">
        {visible.map((note) => (
          <article className="card note" key={note.id}>
            <div className="note-top">
              <span className="pill">{note.tag}</span>
              {note.pinned && <Pin size={13} className="note-pin" aria-label="Pinned" />}
            </div>
            {/* The title is the edit control, so the card is reachable by keyboard. */}
            <h3>
              <button type="button" className="note-open" onClick={() => openDialog({ kind: 'note', note })}>
                {note.title}
              </button>
            </h3>
            <p>{note.body}</p>
            <div className="notefoot">
              <span>{note.date}</span>
              <button
                type="button"
                className="iconbtn"
                aria-label={`Delete ${note.title}`}
                onClick={() => setNotes((current) => deleteNote(current, note.id))}
              >
                <X size={13} />
              </button>
            </div>
          </article>
        ))}
      </div>

      {!notes.length && (
        <EmptyState
          card
          className="notes-empty"
          title="Save a thought for later"
          description="Your notes are a quiet place for ideas, plans, and reminders."
          action={
            <button type="button" className="button" onClick={createNote}>
              Create a note
            </button>
          }
        />
      )}
      {notes.length > 0 && !visible.length && (
        <EmptyState card title="No matching notes" description="Try a different word or phrase." />
      )}
    </>
  );
}
