'use client';

import { Plus } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { formatDay, formatDuration, formatTime } from '@/lib/dates';
import { useProjects, useSettings, useToday } from '@/lib/db/hooks';
import { parseQuickAdd, type ParsedTask } from '@/lib/quick-add';
import { describeRepeat } from '@/lib/recurrence';
import { useTaskActions, type TaskDefaults } from './useTaskActions';
import styles from './TaskComposer.module.css';

export function useParsed(text: string): ParsedTask {
  const today = useToday();
  const { weekStartsOn } = useSettings();
  return useMemo(() => parseQuickAdd(text, { today, weekStartsOn }), [text, today, weekStartsOn]);
}

/** What quick add understood, as chips: "Tomorrow · 5 PM · #Home · P1". */
export function ParsedPreview({ parsed }: { parsed: ParsedTask }) {
  const today = useToday();
  const { hour12 } = useSettings();
  const projects = useProjects();
  const chips: { key: string; label: string; tone?: string }[] = [];
  if (parsed.dueDate) chips.push({ key: 'date', label: formatDay(parsed.dueDate, today) });
  if (parsed.dueTime) chips.push({ key: 'time', label: formatTime(parsed.dueTime, hour12) });
  if (parsed.repeat) chips.push({ key: 'repeat', label: describeRepeat(parsed.repeat) });
  if (parsed.projectName) {
    const known = projects?.find((project) => project.name.toLowerCase() === parsed.projectName!.toLowerCase());
    chips.push({ key: 'project', label: known ? `#${known.name}` : `New project: ${parsed.projectName}` });
  }
  if (parsed.priority) chips.push({ key: 'priority', label: `P${parsed.priority}`, tone: `p${parsed.priority}` });
  if (parsed.estimate) chips.push({ key: 'estimate', label: formatDuration(parsed.estimate) });
  if (chips.length === 0) return null;
  return (
    <div className={styles.preview} aria-live="polite">
      {chips.map((chip) => (
        <span key={chip.key} className={`chip ${chip.tone ? styles[chip.tone] : ''}`}>
          {chip.label}
        </span>
      ))}
    </div>
  );
}

export function TaskComposer({
  defaults,
  placeholder = 'Add a task — try “Call Sam tomorrow 4pm #work”',
}: {
  defaults?: TaskDefaults;
  placeholder?: string;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parsed = useParsed(text);
  const { create } = useTaskActions();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!parsed.title || busy) return;
    setBusy(true);
    try {
      await create(parsed, defaults);
      setText('');
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <form className={styles.composer} onSubmit={submit} data-composer="">
      <div className={styles.row}>
        <Plus className={styles.icon} aria-hidden="true" />
        <input
          ref={input}
          className={styles.input}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setText('');
          }}
          placeholder={placeholder}
          aria-label="New task"
          enterKeyHint="done"
          maxLength={500}
        />
        {text && (
          <button type="submit" className="btn btn-primary btn-sm" disabled={!parsed.title || busy}>
            Add
          </button>
        )}
      </div>
      {text && <ParsedPreview parsed={parsed} />}
    </form>
  );
}
