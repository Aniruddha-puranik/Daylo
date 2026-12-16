'use client';

import { Maximize2, Minimize2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

  // Distraction-free mode: only for a focus block that is under way.
  const [zenWanted, setZenWanted] = useState(false);
  const zen = zenWanted && state.mode === 'focus' && state.status !== 'idle';
  if (zenWanted && !zen) setZenWanted(false);
  const idle = useIdle(zen && running);
  useZenEffects(zen, running, () => setZenWanted(false));

  function enterZen() {
    setZenWanted(true);
    const root = document.documentElement;
    if (!document.fullscreenElement && root.requestFullscreen) {
      root.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
    }
  }

  function exitZen() {
    setZenWanted(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  function startOrPause() {
    if (running) return timer.pause();
    timer.start();
    if (state.mode === 'focus' && (settings.focusFullscreen ?? true)) enterZen();
  }

  function timerCard() {
    return (
      <section
        className={`card ${styles.timer}`}
        data-mode={state.mode}
        data-running={running || undefined}
        data-zen={zen || undefined}
        data-idle={(zen && idle) || undefined}
        aria-label={zen ? 'Focus, full screen' : undefined}
      >
        {zen && (
          <button
            type="button"
            className={`btn btn-ghost btn-icon ${styles.exit}`}
            onClick={exitZen}
            aria-label="Leave full screen"
            title="Leave full screen (Esc)"
          >
            <Minimize2 aria-hidden="true" />
          </button>
        )}
        {zen && <p className={styles.zenTask}>{current?.title ?? 'Focus'}</p>}

        {!zen && (
          <Segmented
            label="Timer mode"
            value={state.mode}
            onChange={(mode) => timer.setMode(mode)}
            options={(['focus', 'short', 'long'] as const).map((mode) => ({ value: mode, label: MODE_LABEL[mode] }))}
          />
        )}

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
          {!zen && (
            <button
              type="button"
              className="btn btn-icon btn-lg"
              onClick={timer.reset}
              aria-label="Reset"
              disabled={state.status === 'idle'}
            >
              <RotateCcw aria-hidden="true" />
            </button>
          )}
          <button type="button" className={`btn btn-primary btn-lg ${styles.main}`} onClick={startOrPause}>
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

        {!zen && state.mode === 'focus' && state.status !== 'idle' && (
          <button type="button" className={`btn btn-ghost btn-sm ${styles.enter}`} onClick={enterZen}>
            <Maximize2 aria-hidden="true" /> Full screen
          </button>
        )}

        {!zen && (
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
        )}

        <p className={styles.cycle} aria-label={`${state.streak} of ${LONG_BREAK_EVERY} sessions before a long break`}>
          {Array.from({ length: LONG_BREAK_EVERY }, (_, index) => (
            <span key={index} className={index < state.streak ? styles.filled : undefined} />
          ))}
        </p>
      </section>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Wellbeing" title="Focus">
        One thing at a time. Breaks follow automatically, with a longer one every {LONG_BREAK_EVERY} sessions.
      </PageHeader>

      {zen ? null : timerCard()}
      {zen && createPortal(timerCard(), document.body)}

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

/** True after a few still seconds, so the full-screen controls can fade away; any movement or key brings them back. */
function useIdle(active: boolean, delay = 3500): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!active) return;
    let timeout = window.setTimeout(() => setIdle(true), delay);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setIdle(true), delay);
    };
    const events = ['pointermove', 'pointerdown', 'keydown', 'touchstart'] as const;
    events.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => {
      window.clearTimeout(timeout);
      events.forEach((name) => window.removeEventListener(name, wake));
      setIdle(false);
    };
  }, [active, delay]);
  return idle;
}

type WakeLock = { release: () => Promise<void> };

/**
 * While full screen: Esc (or the browser leaving full screen) closes it, the page underneath stops scrolling, and the
 * screen is kept awake during a running block where the browser allows it.
 */
function useZenEffects(zen: boolean, running: boolean, close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (!zen) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      return;
    }
    let wasFull = Boolean(document.fullscreenElement);
    const onFullscreen = () => {
      if (document.fullscreenElement) wasFull = true;
      else if (wasFull) closeRef.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
    };
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onKey);
    };
  }, [zen]);

  useEffect(() => {
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLock> } })
      .wakeLock;
    if (!zen || !running || !wakeLock) return;
    let lock: WakeLock | null = null;
    let cancelled = false;
    const request = () => {
      if (document.visibilityState !== 'visible') return;
      wakeLock
        .request('screen')
        .then((next) => {
          if (cancelled) void next.release();
          else lock = next;
        })
        .catch(() => undefined);
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, [zen, running]);
}
