'use client';

import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';
import { useTimer } from '@/components/focus/TimerProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { Segmented } from '@/components/ui/Segmented';
import { formatDuration, formatTime, nowTime } from '@/lib/dates';
import { useSessions, useSettings, useTasks, useToday } from '@/lib/db/hooks';
import { selectToday, sortTasks } from '@/lib/select';
import { formatClock, LONG_BREAK_EVERY, type TimerMode } from '@/lib/timer';
import styles from './FocusView.module.css';

const MODE_LABEL: Record<TimerMode, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function FocusView() {
  const timer = useTimer();
  const tasks = useTasks();
  const today = useToday();
  const settings = useSettings();
  const sessions = useSessions(today);
  const params = useSearchParams();
  const handled = useRef(false);
  const { state, remaining } = timer;

  // `/focus?task=…` (from a task) and `/focus?start=1` (from the command menu).
  useEffect(() => {
    if (handled.current || !timer.ready) return;
    handled.current = true;
    const taskId = params.get('task');
    if (taskId) timer.setTask(taskId);
    if ((taskId || params.get('start')) && state.status === 'idle') {
      if (state.mode !== 'focus') timer.setMode('focus');
      window.setTimeout(timer.start, 0);
    }
  }, [params, timer, state.status, state.mode]);

  const choices = useMemo(() => {
    const view = selectToday(tasks ?? [], today);
    const rest = sortTasks((tasks ?? []).filter((task) => task.deletedAt === null && task.completedAt === null));
    const seen = new Set([...view.overdue, ...view.due].map((task) => task.id));
    return { today: [...view.overdue, ...view.due], other: rest.filter((task) => !seen.has(task.id)).slice(0, 30) };
  }, [tasks, today]);
  const current = tasks?.find((task) => task.id === state.taskId);
  const focusToday = (sessions ?? []).filter((session) => session.kind === 'focus' && session.deletedAt === null);
  const minutesToday = Math.round(focusToday.reduce((sum, session) => sum + session.minutes, 0));
  const progress = state.total ? 1 - remaining / state.total : 0;
  const running = state.status === 'running';

  return (
    <>
      <PageHeader eyebrow="Wellbeing" title="Focus">
        One thing at a time. Breaks follow automatically, with a longer one every {LONG_BREAK_EVERY} sessions.
      </PageHeader>

      <section className={`card ${styles.timer}`} data-mode={state.mode} data-running={running || undefined}>
        <Segmented
          label="Timer mode"
          value={state.mode}
          onChange={(mode) => timer.setMode(mode)}
          options={(['focus', 'short', 'long'] as const).map((mode) => ({ value: mode, label: MODE_LABEL[mode] }))}
        />

        <div
          className={styles.ring}
          role="timer"
          aria-label={`${MODE_LABEL[state.mode]}: ${formatClock(remaining)} left`}
        >
          <span className={styles.aura} aria-hidden="true" />
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r={RADIUS} className={styles.track} />
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              className={styles.progress}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
            />
          </svg>
          <div className={styles.readout}>
            <span className={`tabular ${styles.clock}`}>{formatClock(remaining)}</span>
            <span className="muted">
              {state.status === 'paused' ? 'Paused' : running ? MODE_LABEL[state.mode] : 'Ready'}
            </span>
          </div>
        </div>

        <div className={styles.controls}>
          <button
            type="button"
            className="btn btn-icon btn-lg"
            onClick={timer.reset}
            aria-label="Reset"
            disabled={state.status === 'idle'}
          >
            <RotateCcw aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`btn btn-primary btn-lg ${styles.main}`}
            onClick={running ? timer.pause : timer.start}
          >
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            {running ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Start'}
          </button>
          <button
            type="button"
            className="btn btn-icon btn-lg"
            onClick={timer.finish}
            aria-label={state.mode === 'focus' ? 'Finish early' : 'Skip break'}
            title={state.mode === 'focus' ? 'Finish early' : 'Skip break'}
          >
            <SkipForward aria-hidden="true" />
          </button>
        </div>

        <label className={`field ${styles.task}`}>
          <span>Working on</span>
          <select
            className="select"
            value={state.taskId ?? ''}
            onChange={(event) => timer.setTask(event.target.value || null)}
          >
            <option value="">Nothing specific</option>
            {current && current.completedAt !== null && <option value={current.id}>{current.title}</option>}
            {choices.today.length > 0 && (
              <optgroup label="Today">
                {choices.today.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </optgroup>
            )}
            {choices.other.length > 0 && (
              <optgroup label="Other tasks">
                {choices.other.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>

        <p className={styles.cycle} aria-label={`${state.streak} of ${LONG_BREAK_EVERY} sessions before a long break`}>
          {Array.from({ length: LONG_BREAK_EVERY }, (_, index) => (
            <span key={index} className={index < state.streak ? styles.filled : undefined} />
          ))}
        </p>
      </section>

      <section className={styles.today}>
        <div className={styles.stat}>
          <span className="eyebrow">Focused today</span>
          <strong className="display">{formatDuration(minutesToday)}</strong>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Sessions</span>
          <strong className="display">{focusToday.length}</strong>
        </div>
        <div className={styles.stat}>
          <span className="eyebrow">Block length</span>
          <strong className="display">{settings.focusMinutes}m</strong>
        </div>
      </section>

      {focusToday.length > 0 && (
        <ul className={styles.log}>
          {[...focusToday]
            .sort((a, b) => b.startedAt - a.startedAt)
            .map((session) => {
              const task = tasks?.find((item) => item.id === session.taskId);
              return (
                <li key={session.id}>
                  <span className="tabular muted">
                    {formatTime(nowTime(new Date(session.startedAt)), settings.hour12)}
                  </span>
                  <span>{task?.title ?? 'Focus'}</span>
                  <span className="tabular muted">{formatDuration(Math.round(session.minutes))}</span>
                </li>
              );
            })}
        </ul>
      )}
    </>
  );
}
