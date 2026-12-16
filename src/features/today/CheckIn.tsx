'use client';

import { Annoyed, Frown, Laugh, Meh, Pencil, Smile, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useCheckin } from '@/lib/db/hooks';
import type { Checkin } from '@/lib/db/schema';
import { saveCheckin } from '@/lib/db/wellbeing';
import styles from './CheckIn.module.css';

/** Mood colours run from a cool slate for a rough day to a warm clay for a great one. */
export const MOODS: { value: number; label: string; icon: LucideIcon; color: string }[] = [
  { value: 1, label: 'Rough', icon: Frown, color: 'slate' },
  { value: 2, label: 'Low', icon: Annoyed, color: 'sky' },
  { value: 3, label: 'Okay', icon: Meh, color: 'sage' },
  { value: 4, label: 'Good', icon: Smile, color: 'amber' },
  { value: 5, label: 'Great', icon: Laugh, color: 'clay' },
];

/** Inline style giving an element its mood colour as `--mood`. */
export const moodStyle = (color: string | undefined) =>
  (color ? { '--mood': `var(--${color})` } : undefined) as React.CSSProperties | undefined;

export const ENERGY = ['Drained', 'Tired', 'Steady', 'Lively', 'Charged'];

/** Today's check-in: how the day feels, how much energy there is, and a line to remember it by. */
export function CheckIn({ today }: { today: string }) {
  const checkin = useCheckin(today);
  // null: decided by the data (open until filled in). Once touched, the card stays open until Done.
  const [open, setOpen] = useState<boolean | null>(null);
  if (checkin === undefined) return null;
  const complete = checkin !== null && checkin.mood !== null && checkin.energy !== null;
  if (!(open ?? !complete) && checkin) return <CheckInSummary checkin={checkin} onEdit={() => setOpen(true)} />;
  return (
    <CheckInCard
      key={today}
      today={today}
      checkin={checkin}
      onTouch={() => setOpen(true)}
      onDone={() => setOpen(false)}
    />
  );
}

function CheckInSummary({ checkin, onEdit }: { checkin: Checkin; onEdit: () => void }) {
  const mood = MOODS.find((option) => option.value === checkin.mood)!;
  return (
    <motion.section
      className={`card ${styles.summary}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Today's check-in"
    >
      <span className={styles.summaryMood} style={moodStyle(mood.color)}>
        <mood.icon aria-hidden="true" />
      </span>
      <span className={styles.summaryText}>
        <strong>Feeling {mood.label.toLowerCase()}</strong>
        <span className="hint">
          Energy: {ENERGY[(checkin.energy ?? 3) - 1]!.toLowerCase()}
          {checkin.note && <> · “{checkin.note}”</>}
        </span>
      </span>
      <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onEdit} aria-label="Edit check-in">
        <Pencil aria-hidden="true" />
      </button>
    </motion.section>
  );
}

function CheckInCard({
  today,
  checkin,
  onTouch,
  onDone,
}: {
  today: string;
  checkin: Checkin | null;
  onTouch: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState(checkin?.note ?? '');
  const mood = checkin?.mood ?? null;
  const energy = checkin?.energy ?? null;
  const saveNote = () => {
    if (note.trim() !== (checkin?.note ?? '')) void saveCheckin(today, { note: note.trim() });
  };

  return (
    <section
      className={`card ${styles.card}`}
      aria-labelledby="checkin-title"
      onPointerDown={onTouch}
      onFocus={onTouch}
    >
      <div className={styles.head}>
        <h2 id="checkin-title" className={styles.title}>
          How are you today?
        </h2>
        <span className="hint">A ten-second check-in. Review shows how your week felt.</span>
      </div>

      <div className={styles.row} role="radiogroup" aria-label="Mood">
        {MOODS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={mood === option.value}
            className={styles.mood}
            style={moodStyle(option.color)}
            onClick={() => void saveCheckin(today, { mood: option.value })}
          >
            <option.icon aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.energyRow}>
        <span className={styles.energyLabel}>Energy</span>
        <div className={styles.energy} role="radiogroup" aria-label="Energy">
          {ENERGY.map((label, index) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={energy === index + 1}
              aria-label={label}
              title={label}
              className={styles.bar}
              data-on={(energy !== null && index < energy) || undefined}
              style={{ '--h': `${40 + index * 15}%` } as React.CSSProperties}
              onClick={() => void saveCheckin(today, { energy: index + 1 })}
            />
          ))}
        </div>
        <span className={`hint ${styles.energyValue}`}>{energy ? ENERGY[energy - 1] : 'Tap a bar'}</span>
      </div>

      <input
        className="input"
        value={note}
        maxLength={2000}
        placeholder="One line about today (optional)"
        aria-label="One line about today"
        onChange={(event) => setNote(event.target.value)}
        onBlur={saveNote}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
      />

      <AnimatePresence>
        {mood !== null && energy !== null && (
          <motion.div
            className={styles.actions}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                saveNote();
                onDone();
              }}
            >
              Done
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
