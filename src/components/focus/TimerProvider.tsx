'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useToast } from '@/components/ui/Toast';
import { useSettings } from '@/lib/db/hooks';
import { logSession } from '@/lib/db/wellbeing';
import { notify } from '@/lib/notify';
import { playChime } from '@/lib/sound';
import {
  advance,
  durationOf,
  elapsedMinutes,
  formatClock,
  initialTimer,
  pause as pauseTimer,
  remainingAt,
  reset as resetTimer,
  start as startTimer,
  switchMode,
  type Durations,
  type TimerMode,
  type TimerState,
} from '@/lib/timer';
import { timerStore } from './timerStore';

type TimerApi = {
  /** False until the saved timer has been read on the client. */
  ready: boolean;
  state: TimerState;
  remaining: number;
  durations: Durations;
  start: () => void;
  pause: () => void;
  reset: () => void;
  setMode: (mode: TimerMode) => void;
  setTask: (taskId: string | null) => void;
  /** Ends the current block now, logging the minutes already spent in focus. */
  finish: () => void;
};

const TimerContext = createContext<TimerApi | null>(null);
const noSubscribe = () => () => undefined;

/** An idle timer always shows the current setting, so changing "Focus block" in Settings applies at once. */
function normalize(state: TimerState, durations: Durations): TimerState {
  return state.status === 'idle' && state.total !== durationOf(state.mode, durations)
    ? switchMode(state, state.mode, durations)
    : state;
}

/** The focus timer lives above every page, so it keeps running while you move around the app. */
export function TimerProvider({ children }: { children: React.ReactNode }) {
  const settings = useSettings();
  const toast = useToast();
  const durations = useMemo<Durations>(
    () => ({ focus: settings.focusMinutes, short: settings.shortBreakMinutes, long: settings.longBreakMinutes }),
    [settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes],
  );
  const stored = useSyncExternalStore(timerStore.subscribe, timerStore.get, () => null);
  const ready = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const state = useMemo(() => normalize(stored ?? initialTimer(durations), durations), [stored, durations]);
  const [now, setNow] = useState(() => Date.now());
  const completing = useRef(false);

  const update = useCallback(
    (change: (current: TimerState) => TimerState) =>
      timerStore.set(change(normalize(timerStore.get() ?? initialTimer(durations), durations))),
    [durations],
  );

  const complete = useCallback(
    async (finished: TimerState, minutes: number) => {
      if (finished.mode === 'focus' && minutes >= 1) {
        await logSession({
          kind: 'focus',
          minutes,
          taskId: finished.taskId,
          startedAt: finished.startedAt ?? undefined,
        });
      }
      if (settings.sounds) playChime();
      const message = finished.mode === 'focus' ? 'Focus block done. Take a break.' : 'Break over. Ready when you are.';
      toast.show(message);
      if (document.hidden) void notify('Daylo', message, 'daylo-timer');
    },
    [settings.sounds, toast],
  );

  useEffect(() => {
    if (state.status !== 'running') return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [state.status]);

  const remaining = remainingAt(state, now);

  useEffect(() => {
    if (state.status !== 'running' || remaining > 0 || completing.current) return;
    completing.current = true;
    timerStore.set(advance(state, durations));
    void complete(state, state.total / 60_000).finally(() => {
      completing.current = false;
    });
  }, [remaining, state, durations, complete]);

  useEffect(() => {
    const base = document.title.replace(/^\d\d:\d\d · /, '');
    document.title = state.status === 'running' ? `${formatClock(remaining)} · ${base}` : base;
  }, [remaining, state.status]);

  const api = useMemo<TimerApi>(
    () => ({
      ready,
      state,
      remaining,
      durations,
      start: () => {
        setNow(Date.now());
        update((current) => startTimer(current, Date.now()));
      },
      pause: () => update((current) => pauseTimer(current, Date.now())),
      reset: () => update((current) => resetTimer(current, durations)),
      setMode: (mode) => update((current) => switchMode(current, mode, durations)),
      setTask: (taskId) => update((current) => ({ ...current, taskId })),
      finish: () => {
        const minutes = elapsedMinutes(state, Date.now());
        update((current) => advance(current, durations));
        void complete(state, minutes);
      },
    }),
    [ready, state, remaining, durations, update, complete],
  );

  return <TimerContext.Provider value={api}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerApi {
  const api = useContext(TimerContext);
  if (!api) throw new Error('useTimer must be used inside <TimerProvider>');
  return api;
}
