'use client';

import { Check, Flame, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ColorPicker } from '@/components/projects/ProjectDialog';
import { Dialog } from '@/components/ui/Dialog';
import { SproutSpot } from '@/components/art/Spots';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { addDays, orderedWeekdays, partsOf, WEEKDAY_SHORT, weekDays, weekdayOf } from '@/lib/dates';
import { useHabitLogs, useHabits, useSettings, useToday } from '@/lib/db/hooks';
import type { Habit, ProjectColor } from '@/lib/db/schema';
import { createHabit, deleteHabit, restoreHabit, toggleHabit, updateHabit } from '@/lib/db/wellbeing';
import { habitCounts, habitDays, habitRate, habitStreak, isPlanned } from '@/lib/select';
import styles from './HabitsView.module.css';

export function HabitsView() {
  const habits = useHabits();
  const today = useToday();
  const { weekStartsOn } = useSettings();
  // A long look-back so streaks are exact; logs are tiny.
  const logs = useHabitLogs(addDays(today, -400));
  const done = useMemo(() => habitDays(logs ?? [], habits ?? []), [logs, habits]);
  const counts = useMemo(() => habitCounts(logs ?? []), [logs]);
  const week = weekDays(today, weekStartsOn);
  const last30 = Array.from({ length: 30 }, (_, index) => addDays(today, -index));
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const rate = habits ? habitRate(habits, done, last30) : null;

  return (
    <>
      <PageHeader
        eyebrow="Wellbeing"
        title="Habits"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus aria-hidden="true" /> New habit
          </button>
        }
      >
        {rate !== null
          ? `${Math.round(rate * 100)}% of planned days kept over the last 30 days.`
          : 'Small things, done often.'}
      </PageHeader>

      {habits?.length === 0 && (
        <EmptyState
          art={<SproutSpot />}
          title="Start with one small habit"
          action={
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus aria-hidden="true" /> New habit
            </button>
          }
        >
          Read ten pages, a short walk, 8 glasses of water. Pick the days it fits, and check it off from Today.
        </EmptyState>
      )}

      {habits && habits.length > 0 && (
        <div className={`card ${styles.table}`}>
          <div className={styles.head}>
            <span />
            {week.map((day) => (
              <span key={day} className={day === today ? styles.todayHead : undefined}>
                {WEEKDAY_SHORT[weekdayOf(day)]}
                <small>{partsOf(day).day}</small>
              </span>
            ))}
            <span className={styles.streakHead}>Streak</span>
          </div>
          {habits.map((habit) => {
            const days = done.get(habit.id) ?? new Set<string>();
            const streak = habitStreak(habit, days, today);
            return (
              <div
                key={habit.id}
                className={styles.row}
                style={{ '--habit': `var(--${habit.color})` } as React.CSSProperties}
              >
                <button type="button" className={styles.name} onClick={() => setEditing(habit)}>
                  <span className="dot" style={{ '--dot': 'var(--habit)' } as React.CSSProperties} />
                  <span>{habit.name}</span>
                  {(habit.target ?? 1) > 1 && (
                    <span className={styles.goal}>
                      {habit.target}
                      {habit.unit ? ` ${habit.unit}` : '×'}
                    </span>
                  )}
                  <Pencil className={styles.editIcon} aria-hidden="true" />
                </button>
                {week.map((day) => {
                  const checked = days.has(day);
                  const target = habit.target ?? 1;
                  const count = counts.get(habit.id)?.get(day) ?? 0;
                  const planned = isPlanned(habit, day);
                  const future = day > today;
                  return (
                    <button
                      key={day}
                      type="button"
                      className={styles.cell}
                      data-planned={planned}
                      aria-pressed={checked}
                      disabled={future}
                      aria-label={`${habit.name}, ${WEEKDAY_SHORT[weekdayOf(day)]} ${partsOf(day).day}${target > 1 ? `, ${count} of ${target}` : ''}${planned ? '' : ' (rest day)'}`}
                      onClick={() => void toggleHabit(habit.id, day, target)}
                      style={
                        target > 1 && !checked && count > 0
                          ? ({ '--progress': count / target } as React.CSSProperties)
                          : undefined
                      }
                      data-partial={(target > 1 && !checked && count > 0) || undefined}
                    >
                      {checked ? (
                        <Check aria-hidden="true" />
                      ) : target > 1 && count > 0 ? (
                        <span className={`tabular ${styles.cellCount}`}>{count}</span>
                      ) : null}
                    </button>
                  );
                })}
                <span className={styles.streak} title={`${streak} planned days in a row`}>
                  {streak > 0 && <Flame aria-hidden="true" />}
                  {streak}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <HabitDialog habit={editing} onClose={() => setEditing(null)} />
    </>
  );
}

const DAY_PRESETS = [
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'Weekdays', days: [1, 2, 3, 4, 5] },
  { label: 'Weekends', days: [0, 6] },
];

function HabitDialog({ habit, onClose }: { habit: Habit | 'new' | null; onClose: () => void }) {
  const existing = habit && habit !== 'new' ? habit : undefined;
  return (
    <Dialog open={habit !== null} onClose={onClose} title={existing ? 'Edit habit' : 'New habit'}>
      {habit !== null && <HabitForm key={existing?.id ?? 'new'} habit={existing} onClose={onClose} />}
    </Dialog>
  );
}

function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { weekStartsOn } = useSettings();
  const toast = useToast();
  const [name, setName] = useState(habit?.name ?? '');
  const [days, setDays] = useState<number[]>(habit?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [color, setColor] = useState<ProjectColor>(habit?.color ?? 'sage');
  const [target, setTarget] = useState(habit?.target ?? 1);
  const [unit, setUnit] = useState(habit?.unit ?? '');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || days.length === 0) return;
    const goal = { target, unit: target > 1 ? unit.trim() : '' };
    if (habit) await updateHabit(habit.id, { name: name.trim(), days, color, ...goal });
    else await createHabit(name.trim(), days, color, goal);
    onClose();
  }

  async function remove() {
    if (!habit) return;
    await deleteHabit(habit.id);
    onClose();
    toast.show(`Deleted “${habit.name}”`, { label: 'Undo', run: () => void restoreHabit(habit.id) });
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className="field">
        <span>Habit</span>
        <input
          data-autofocus
          className="input"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Read 10 pages"
        />
      </label>
      <div className="field">
        <span>On these days</span>
        <div className={styles.presets}>
          {DAY_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`chip ${styles.preset}`}
              aria-pressed={preset.days.length === days.length && preset.days.every((day) => days.includes(day))}
              onClick={() => setDays(preset.days)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className={styles.days}>
          {orderedWeekdays(weekStartsOn).map((day) => (
            <button
              key={day}
              type="button"
              className={styles.day}
              aria-pressed={days.includes(day)}
              aria-label={WEEKDAY_SHORT[day]}
              onClick={() =>
                setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]))
              }
            >
              {WEEKDAY_SHORT[day]!.charAt(0)}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>Daily goal</span>
        <div className={styles.goalRow}>
          <div className={styles.stepper}>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={() => setTarget((value) => Math.max(1, value - 1))}
              disabled={target <= 1}
              aria-label="Fewer times a day"
            >
              <Minus aria-hidden="true" />
            </button>
            <span className={`tabular ${styles.stepValue}`} aria-live="polite">
              {target === 1 ? 'Once' : `${target}×`}
            </span>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={() => setTarget((value) => Math.min(50, value + 1))}
              disabled={target >= 50}
              aria-label="More times a day"
            >
              <Plus aria-hidden="true" />
            </button>
          </div>
          {target > 1 && (
            <input
              className="input"
              value={unit}
              maxLength={24}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="glasses, pages, minutes…"
              aria-label="What you are counting"
            />
          )}
        </div>
        <span className="hint">
          {target === 1
            ? 'A simple check-off. Raise it for things you count, like 8 glasses of water.'
            : `Tap it ${target} times a day on Today; it is done when it reaches ${target}.`}
        </span>
      </div>
      <div className="field">
        <span>Colour</span>
        <ColorPicker value={color} onChange={setColor} />
      </div>
      <div className={styles.actions}>
        {habit && (
          <button type="button" className="btn btn-ghost btn-danger" onClick={() => void remove()}>
            <Trash2 aria-hidden="true" /> Delete
          </button>
        )}
        <span className={styles.spacer} />
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={!name.trim() || days.length === 0}>
          {habit ? 'Save' : 'Add habit'}
        </button>
      </div>
    </form>
  );
}
