import { useEffect, useRef, useState } from 'react';
import { playFocusChime } from '@/lib/audio';
import { secondsRemaining } from '@/lib/productivity';
import { STORAGE_KEYS, usePersistentState } from '@/lib/storage';

export const FOCUS_DURATIONS = [15, 25, 45, 60] as const;

type TimerState = { start: number | null; minutes: number; remaining: number | null };
export type FocusStatus = 'idle' | 'running' | 'paused';

const DEFAULT_TIMER: TimerState = { start: null, minutes: 25, remaining: null };
const TICK_MS = 500;

/**
 * Focus (pomodoro) timer persisted to localStorage, so it survives reloads.
 * `onComplete` fires exactly once per finished session.
 */
export function useFocusTimer(onComplete: (minutes: number) => void) {
  const [timer, setTimer] = usePersistentState<TimerState>(STORAGE_KEYS.timer, DEFAULT_TIMER);
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_TIMER.minutes * 60);

  const onCompleteRef = useRef(onComplete);
  const completedStartRef = useRef<number | null>(null);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  useEffect(() => {
    const tick = () => {
      const remaining = secondsRemaining(timer.start, timer.minutes, Date.now(), timer.remaining);
      setSecondsLeft(remaining);
      if (!timer.start || remaining > 0 || completedStartRef.current === timer.start) return;

      completedStartRef.current = timer.start;
      playFocusChime();
      onCompleteRef.current(timer.minutes);
      setTimer((current) => ({ ...current, start: null, remaining: null }));
    };
    tick();
    const id = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(id);
  }, [timer, setTimer]);

  const status: FocusStatus = timer.start ? 'running' : timer.remaining != null ? 'paused' : 'idle';

  function toggle() {
    if (timer.start) {
      const remaining = secondsRemaining(timer.start, timer.minutes, Date.now(), timer.remaining);
      setSecondsLeft(remaining);
      setTimer({ ...timer, start: null, remaining });
    } else {
      setTimer({ ...timer, start: Date.now(), remaining: timer.remaining ?? timer.minutes * 60 });
    }
  }

  function reset(minutes = timer.minutes) {
    setTimer({ start: null, minutes, remaining: null });
    setSecondsLeft(minutes * 60);
  }

  return { minutes: timer.minutes, secondsLeft, status, toggle, reset };
}
