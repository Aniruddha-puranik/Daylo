'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CountUp } from '@/components/motion/CountUp';
import { TaskList } from '@/components/tasks/TaskList';
import { useTaskActions } from '@/components/tasks/useTaskActions';
import { PageHeader } from '@/components/ui/PageHeader';
import { addDays, formatDuration, MONTH_SHORT, partsOf, WEEKDAY_SHORT, weekDays, weekdayOf } from '@/lib/dates';
import { useHabitLogs, useHabits, useSessions, useSettings, useTasks, useToday } from '@/lib/db/hooks';
import { habitDays, habitRate, selectToday, selectWeek } from '@/lib/select';
import { WeekFeelings } from './WeekFeelings';
import styles from './ReviewView.module.css';

const label = (iso: string) => {
  const { month, day } = partsOf(iso);
  return `${MONTH_SHORT[month]} ${day}`;
};

export function ReviewView() {
  const today = useToday();
  const { weekStartsOn } = useSettings();
  const [offset, setOffset] = useState(0);
  const week = useMemo(() => weekDays(addDays(today, offset * 7), weekStartsOn), [today, offset, weekStartsOn]);
  const first = week[0]!;
  const tasks = useTasks();
  const sessions = useSessions(first);
  const habits = useHabits();
  const logs = useHabitLogs(first);
  const { moveToToday } = useTaskActions();

  const stats = useMemo(() => selectWeek(tasks ?? [], sessions ?? [], week), [tasks, sessions, week]);
  const habitScore = useMemo(
    () =>
      habits
        ? habitRate(
            habits,
            habitDays(logs ?? [], habits ?? []),
            week.filter((day) => day <= today),
          )
        : null,
    [habits, logs, week, today],
  );
  const overdue = useMemo(() => selectToday(tasks ?? [], today).overdue, [tasks, today]);
  const maxTasks = Math.max(1, ...stats.perDay.map((day) => day.tasks));
  const maxFocus = Math.max(1, ...stats.perDay.map((day) => day.focus));
  const busiest = [...stats.perDay].sort((a, b) => b.tasks - a.tasks)[0];

  return (
    <>
      <PageHeader
        eyebrow={offset === 0 ? 'This week' : offset === -1 ? 'Last week' : `${-offset} weeks ago`}
        title="Weekly review"
        actions={
          <>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setOffset((value) => value - 1)}
              aria-label="Previous week"
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setOffset((value) => Math.min(0, value + 1))}
              disabled={offset === 0}
              aria-label="Next week"
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        }
      >
        {label(first)} – {label(week[6]!)}
      </PageHeader>

      <section className={`${styles.stats} stagger`} key={first}>
        <div className={styles.stat}>
          <span className="eyebrow">Tasks done</span>
          <strong className="display">
            <CountUp value={stats.completed.length} />
          </strong>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Focus time</span>
          <strong className="display">
            <CountUp value={stats.focusMinutes} format={(n) => formatDuration(Math.round(n))} />
          </strong>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Habits kept</span>
          <strong className="display">
            {habitScore === null ? '—' : <CountUp value={habitScore * 100} format={(n) => `${Math.round(n)}%`} />}
          </strong>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Mindful minutes</span>
          <strong className="display">
            <CountUp value={stats.mindfulMinutes} format={(n) => formatDuration(Math.round(n))} />
          </strong>
        </div>
      </section>

      <section className={`card ${styles.chart}`} aria-label="Tasks done and focus minutes per day">
        <div className={styles.legend}>
          <span>
            <i className={styles.keyTasks} /> Tasks done
          </span>
          <span>
            <i className={styles.keyFocus} /> Focus minutes
          </span>
        </div>
        <div className={styles.bars} key={first}>
          {stats.perDay.map((day, index) => (
            <div
              key={day.date}
              className={styles.day}
              data-today={day.date === today || undefined}
              style={{ '--i': index } as React.CSSProperties}
            >
              <div className={styles.columns}>
                <span
                  className={styles.barTasks}
                  style={{ height: `${(day.tasks / maxTasks) * 100}%` }}
                  title={`${day.tasks} tasks`}
                />
                <span
                  className={styles.barFocus}
                  style={{ height: `${(day.focus / maxFocus) * 100}%` }}
                  title={`${Math.round(day.focus)} focus minutes`}
                />
              </div>
              <span className={styles.dayLabel}>{WEEKDAY_SHORT[weekdayOf(day.date)]}</span>
              <span className={`tabular ${styles.dayValue}`}>{day.tasks || ''}</span>
            </div>
          ))}
        </div>
        {busiest && busiest.tasks > 0 && (
          <p className="hint">
            Your busiest day was {WEEKDAY_SHORT[weekdayOf(busiest.date)]} with {busiest.tasks}{' '}
            {busiest.tasks === 1 ? 'task' : 'tasks'} done.
          </p>
        )}
      </section>

      <WeekFeelings key={`feelings-${first}`} week={week} today={today} />

      <div className={styles.lists}>
        {offset === 0 && overdue.length > 0 && (
          <TaskList
            title={
              <>
                Carry over <span className="muted">{overdue.length}</span>
              </>
            }
            aside={
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void moveToToday(overdue)}>
                Move all to today
              </button>
            }
            tasks={overdue}
          />
        )}
        {stats.completed.length > 0 && (
          <TaskList
            title={
              <>
                Finished <span className="muted">{stats.completed.length}</span>
              </>
            }
            tasks={stats.completed.slice(0, 50)}
            showDate={false}
          />
        )}
      </div>
    </>
  );
}
